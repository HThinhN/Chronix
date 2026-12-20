import assert from 'node:assert/strict'
import http from 'node:http'
import net from 'node:net'
import { test } from 'node:test'
import { once } from 'node:events'
import { createProxy } from './local-proxy.mjs'

async function listen(server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return server.address().port
}

function request(port, host, path = '/', method = 'GET', data = undefined) {
  return new Promise((resolve, reject) => {
    const req = http.request({ hostname: '127.0.0.1', port, method, path,
      headers: { host, 'X-Chronix-Environment': 'dev' } }, res => {
      let body = ''
      res.setEncoding('utf8')
      res.on('data', chunk => body += chunk)
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }))
    })
    req.on('error', reject)
    req.end(data)
  })
}

test('short hostnames route UI and API separately, never fall back across environments', async t => {
  const servers = []
  t.after(() => Promise.all(servers.map(server => new Promise(resolve => server.close(resolve)))))
  async function upstream(label) {
    const server = http.createServer((req, res) => {
      let data = ''
      req.on('data', chunk => data += chunk)
      req.on('end', () => res.end([label, req.method, req.url, req.headers.host, req.headers['x-chronix-environment'], data].join('|')))
    })
    servers.push(server)
    return listen(server)
  }
  const routes = {
    'chronix-dev': { frontend: await upstream('DEV UI'), backend: await upstream('DEV API'), environment: 'dev' },
    chronix: { frontend: await upstream('PROD UI'), backend: await upstream('PROD API'), environment: 'prod' },
  }
  const proxy = createProxy(routes)
  servers.push(proxy)
  const port = await listen(proxy)
  assert.equal((await request(port, 'chronix-dev')).body, 'DEV UI|GET|/|chronix-dev|dev|')
  assert.equal((await request(port, 'chronix')).body, 'PROD UI|GET|/|chronix|dev|')
  assert.equal((await request(port, 'chronix-dev:80', '/api/tickets?x=1', 'POST', 'example')).body,
    'DEV API|POST|/api/tickets?x=1|chronix-dev:80|dev|example')
  assert.equal((await request(port, 'chronix', '/api/accounts')).body, 'PROD API|GET|/api/accounts|chronix|dev|')
  assert.equal((await request(port, 'unknown')).status, 404)
  assert.equal((await request(port, 'chronix-dev', '//other.host/api')).status, 404)
  await new Promise(resolve => servers[1].close(resolve))
  const failure = await request(port, 'chronix-dev', '/api/accounts')
  assert.equal(failure.status, 502)
  assert.equal(failure.headers['x-chronix-environment'], 'dev')
  assert.equal((await request(port, 'chronix', '/api/accounts')).status, 200)
})

test('DEV WebSocket upgrade is forwarded, PROD upgrade is rejected', async t => {
  const frontend = http.createServer()
  frontend.on('upgrade', (_req, socket) => {
    socket.write('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n')
    socket.once('data', data => socket.write(data))
    socket.on('end', () => socket.destroy())
  })
  const frontendPort = await listen(frontend)
  const proxy = createProxy({
    'chronix-dev': { frontend: frontendPort, environment: 'dev' },
    chronix: { frontend: frontendPort, environment: 'prod' },
  })
  const port = await listen(proxy)
  t.after(() => { proxy.close(); frontend.close() })
  async function upgrade(host) {
    const socket = net.createConnection({ host: '127.0.0.1', port })
    t.after(() => socket.destroy())
    await once(socket, 'connect')
    socket.write(`GET / HTTP/1.1\r\nHost: ${host}\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n`)
    const [response] = await once(socket, 'data')
    return { socket, response: response.toString() }
  }
  const dev = await upgrade('chronix-dev')
  assert.match(dev.response, /^HTTP\/1.1 101 /)
  dev.socket.write('ping')
  const [echo] = await once(dev.socket, 'data')
  assert.equal(echo.toString(), 'ping')
  dev.socket.destroy()
  const prod = await upgrade('chronix')
  assert.match(prod.response, /^HTTP\/1.1 404 /)
  prod.socket.destroy()
})
