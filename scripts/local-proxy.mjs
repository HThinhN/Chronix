import http from 'node:http'
import { pathToFileURL } from 'node:url'

const localRoutes = {
  'chronix-dev': { frontend: 5173, backend: 8082, environment: 'dev' },
  chronix: { frontend: 4173, backend: 8080, environment: 'prod' },
}

// Only the two known local hostnames can select an upstream.
export function createProxy(routes = localRoutes) {
  function select(req) {
    const host = req.headers.host?.toLowerCase().replace(/:80$/, '')
    if (!Object.hasOwn(routes, host) || !req.url?.startsWith('/') || req.url.startsWith('//')) return null
    return routes[host]
  }

  const server = http.createServer((req, res) => {
    const route = select(req)
    if (!route) {
      res.writeHead(404).end('Unknown Chronix hostname.')
      return
    }
    const pathname = req.url.split('?')[0]
    const api = pathname === '/api' || pathname.startsWith('/api/')
    const upstream = http.request({
      hostname: '127.0.0.1', port: api ? route.backend : route.frontend,
      method: req.method, path: req.url,
      headers: { ...req.headers, connection: 'close' },
    }, response => {
      res.writeHead(response.statusCode, response.headers)
      response.pipe(res)
    })
    upstream.on('error', () => {
      if (res.headersSent) return res.destroy()
      res.writeHead(502, api ? {
        'Content-Type': 'application/problem+json',
        'X-Chronix-Environment': route.environment,
      } : { 'Content-Type': 'text/plain' })
      res.end(api
        ? JSON.stringify({ detail: 'Chronix backend is unavailable. Start the correct environment and retry.' })
        : 'Chronix frontend is unavailable. Start the correct environment and retry.')
    })
    req.on('aborted', () => upstream.destroy())
    res.on('close', () => { if (!res.writableEnded) upstream.destroy() })
    req.pipe(upstream)
  })

  // Vite hot reload uses a WebSocket; forward its upgrade to DEV only.
  server.on('upgrade', (req, socket, head) => {
    const route = select(req)
    if (!route || route.environment !== 'dev' || req.headers.upgrade?.toLowerCase() !== 'websocket') {
      socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n')
      return
    }
    const upstream = http.request({
      hostname: '127.0.0.1', port: route.frontend,
      method: req.method, path: req.url, headers: req.headers,
    })
    upstream.on('upgrade', (response, peer, peerHead) => {
      socket.write('HTTP/1.1 101 Switching Protocols\r\n' +
        response.rawHeaders.reduce((header, value, i) => header + value + (i % 2 ? '\r\n' : ': '), '') + '\r\n')
      if (peerHead.length) socket.write(peerHead)
      if (head.length) peer.write(head)
      socket.on('error', () => peer.destroy())
      peer.on('error', () => socket.destroy())
      socket.on('close', () => peer.destroy())
      peer.on('close', () => socket.destroy())
      socket.pipe(peer).pipe(socket)
    })
    upstream.on('response', response => { response.resume(); socket.end('HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n') })
    upstream.on('error', () => socket.destroy())
    socket.on('error', () => upstream.destroy())
    socket.on('close', () => upstream.destroy())
    upstream.end()
  })
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const proxy = createProxy()
  proxy.on('error', error => {
    console.error('Unable to start Chronix local proxy on 127.0.0.1:80:', error.message)
    process.exitCode = 1
  })
  proxy.listen(80, '127.0.0.1', () => {
    console.log('Chronix local proxy: http://chronix-dev (DEV), http://chronix (PROD)')
  })
}
