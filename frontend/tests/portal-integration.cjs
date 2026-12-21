const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')
const { spawn } = require('node:child_process')
const http = require('node:http')

// Isolated browser contract test. Build with vite build --mode e2e first.
// Node 22+ and Windows Edge (or CHRONIX_TEST_BROWSER) required.
const gif = 'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'
function mockApi(gif) {
  const accounts = ['ACTIVE', 'DEAD', 'DELETED'].map((status, i) => ({
    id: i + 1, name: 'Portal' + status, avatar: 'default', status, deletedOn: null,
    learned: 0, activeDays: 0,
  }))
  const images = new Map([[2, gif], [3, gif], ...JSON.parse(sessionStorage.getItem('fixture-images') || '[]')])
  const fixture = window.fixture = { calls: [], failure: '', images }
  window.fetch = async (input, init) => {
    try {
      const req = new Request(input, init)
      const url = new URL(req.url)
      if (url.origin !== 'http://127.0.0.1:8081' || req.headers.get('X-Chronix-Environment') !== 'e2e') {
        throw Error('Unexpected environment; network blocked by fixture')
      }
      const [resource, id, sub] = url.pathname.split('/').filter(Boolean).slice(1)
      const account = accounts.find(a => a.id === Number(id))
      const respond = (data, status = 200, contentType = 'application/json', environment = 'e2e') => new Response(status === 204 ? null : contentType === 'application/json' ? JSON.stringify(data) : data,
        { status, headers: { 'Content-Type': contentType, 'X-Chronix-Environment': environment } })
      fixture.calls.push([req.method, url.pathname])
      if (resource === 'ranking' || resource === 'accounts' && !id) return respond(accounts)
      if (!account) return respond({}, 404)
      if (!sub) return respond(account)
      if (sub === 'archive') return respond({}, 404)
      if (sub === 'weeks') return respond([])
      if (sub === 'storage') return respond({ balance: 0, history: [] })
      if (sub === 'statistics') return respond({ learned: 0, activeDays: 0, tickets: 0, closedWeeks: 0, dailyAverage: 0, weeklyAverage: 0, archiveCredit: 0, daily: [], weekly: [] })
      if (sub !== 'avatar') throw Error('Unexpected request: ' + url.pathname)
      if (fixture.failure === 'get' && req.method === 'GET') return respond({ detail: 'Test load failure' }, 503)
      if (fixture.failure === 'environment' && req.method === 'GET') return respond({}, 404, 'application/json', 'dev')
      if (req.method === 'GET') {
        const bytes = images.get(account.id)
        return bytes ? respond(Uint8Array.from(atob(bytes), c => c.charCodeAt(0)), 200, 'image/gif') : respond({}, 404)
      }
      if (account.status !== 'ACTIVE') return respond({}, 403)
      if (fixture.failure === 'write') return respond({ detail: 'Test upload rejected' }, 400)
      if (req.method === 'PUT') {
        if (!req.headers.get('Content-Type').startsWith('multipart/form-data; boundary=')) throw Error('Missing multipart boundary')
        const file = (await req.formData()).get('file')
        if (!(file instanceof File) || file.type !== 'image/gif') throw Error('Invalid file part')
        images.set(account.id, btoa(String.fromCharCode(...new Uint8Array(await file.arrayBuffer()))))
      } else if (req.method === 'DELETE') images.delete(account.id)
      else throw Error('Unexpected method')
      sessionStorage.setItem('fixture-images', JSON.stringify([...images]))
      if (fixture.failure === 'uncertain') return respond({}, 503)
      return respond(null, 204)
    } catch (error) { fixture.error = String(error); throw error }
  }
}

async function test() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'chronix50-'))
  const browserPath = process.env.CHRONIX_TEST_BROWSER || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  const browser = spawn(browserPath, ['--headless', '--disable-gpu', '--no-first-run', '--no-proxy-server', '--remote-debugging-port=0', '--user-data-dir=' + temp, 'about:blank'], { windowsHide: true, stdio: 'ignore' })
  let launchError
  browser.on('error', error => { launchError = error })
  const dist = path.resolve(__dirname, '../dist')
  const server = http.createServer((req, res) => {
    const name = new URL(req.url, 'http://localhost').pathname
    const file = path.resolve(dist, '.' + (name === '/' ? '/index.html' : name))
    if (!file.startsWith(dist + path.sep)) { res.writeHead(403).end(); return }
    try {
      const type = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[path.extname(file)]
      res.setHeader('Content-Type', type || 'application/octet-stream')
      res.end(fs.readFileSync(file))
    } catch { res.writeHead(404).end() }
  })
  const sleep = ms => new Promise(r => setTimeout(r, ms))
  let ws
  try {
    await new Promise(r => server.listen(0, '127.0.0.1', r))
    let tab
    for (let i = 0; i < 80; i++) {
      if (launchError) throw launchError
      try {
        const port = fs.readFileSync(path.join(temp, 'DevToolsActivePort'), 'utf8').split('\n')[0].trim()
        tab = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page')
        if (tab) break
      } catch { /* browser starting */ }
      await sleep(100)
    }
    assert(tab, 'Browser did not start')
    ws = new WebSocket(tab.webSocketDebuggerUrl)
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject })
    let seq = 0
    const pending = new Map()
    const exceptions = []
    ws.onmessage = event => {
      const message = JSON.parse(event.data)
      if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails)
      const handler = pending.get(message.id)
      if (handler) {
        pending.delete(message.id)
        if (message.error) handler.reject(Error(JSON.stringify(message.error)))
        else handler.resolve(message.result)
      }
    }
    const c = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++seq; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params }))
    })
    const ev = async expression => {
      const result = await c('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
      if (result.exceptionDetails) throw Error(JSON.stringify(result.exceptionDetails))
      return result.result.value
    }
    const wait = async expression => {
      for (let i = 0; i < 100; i++) { if (await ev(expression).catch(() => false)) return; await sleep(100) }
      throw Error('Timed out: ' + expression + ' | ' + await ev('document.body.innerText + JSON.stringify(window.fixture?.error)').catch(() => ''))
    }
    const button = label => `[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(label)} && b.getClientRects().length)`
    const click = async label => { await wait(`${button(label)} && !${button(label)}.disabled`); await ev(`${button(label)}.click()`) }
    const text = value => `document.body.innerText.includes(${JSON.stringify(value)})`
    const openProfile = async id => {
      await wait('!!document.querySelector("#login-profile")')
      await ev(`(()=>{const select=document.querySelector('#login-profile');select.value='${id}';select.dispatchEvent(new Event('change',{bubbles:true}))})()`)
      await click('Login'); await wait('!!document.querySelector(".account-trigger")')
      await ev('document.querySelector(".account-trigger").click()'); await click('Profile')
      await wait('!!document.querySelector(".profile-avatar-image")')
    }
    const logout = async () => { await ev('document.querySelector(".account-trigger").click()'); await click('Log out') }
    const selectFile = async base64 => {
      await click('Change Avatar'); await wait('!!document.querySelector(".avatar-dialog[open]")')
      await ev(`(()=>{const d=new DataTransfer();d.items.add(new File([Uint8Array.from(atob('${base64}'),c=>c.charCodeAt(0))],'test.gif',{type:'image/gif'}));const input=document.querySelector('.avatar-dialog input');input.files=d.files;input.dispatchEvent(new Event('change',{bubbles:true}))})()`)
    }
    await c('Page.enable'); await c('Runtime.enable'); await c('Network.enable')
    await c('Network.setBlockedURLs', { urls: ['*://127.0.0.1:8080/*', '*://127.0.0.1:8081/*', '*://127.0.0.1:8082/*'] })
    await c('Page.addScriptToEvaluateOnNewDocument', { source: `(${mockApi.toString()})(${JSON.stringify(gif)})` })
    const url = `http://127.0.0.1:${server.address().port}/`
    await c('Page.navigate', { url }); await openProfile(1)
    await wait(`${button('Change Avatar')} && !${button('Change Avatar')}.disabled`)
    const original = await ev('document.querySelector(".account-trigger img").src')
    assert.equal(await ev('document.querySelector(".profile-avatar-image").src'), original)
    await selectFile(gif); await click('Preview in Portal'); await wait(text('Not saved'))
    assert.equal(await ev('fixture.images.has(1)'), false)
    await click('Discard Preview'); await selectFile(gif); await click('Preview in Portal'); await click('Save Avatar')
    await wait(text('Avatar saved.')); assert.equal(await ev('fixture.images.get(1)'), gif)
    assert.equal(await ev('document.querySelector(".account-trigger img").src'), original)
    await c('Page.navigate', { url }); await openProfile(1); await wait(text('Saved portal avatar'))
    const replacement = Buffer.from(gif, 'base64'); replacement[13] = 0xff
    const gif2 = replacement.toString('base64')
    await selectFile(gif2); await click('Preview in Portal'); await ev('fixture.failure="write"'); await click('Save Avatar')
    await wait(text('Test upload rejected')); assert.equal(await ev('fixture.images.get(1)'), gif)
    await ev('fixture.failure=""'); await click('Save Avatar'); await wait(text('Avatar saved.')); assert.equal(await ev('fixture.images.get(1)'), gif2)
    await click('Remove Avatar'); await click('Cancel'); assert.equal(await ev('fixture.images.get(1)'), gif2)
    await click('Remove Avatar'); await click('Remove'); await wait(text('Portal avatar removed.')); assert.equal(await ev('fixture.images.has(1)'), false)
    assert.equal(await ev('document.querySelector(".profile-avatar-image").src'), original)
    await selectFile(gif); await click('Preview in Portal'); await ev('fixture.failure="uncertain"'); await click('Save Avatar')
    await wait(text('Change could not be confirmed')); await wait(text('Saved portal avatar')); assert.equal(await ev('fixture.images.get(1)'), gif)
    await ev('fixture.failure="environment"'); await click('\u2190 Back'); await ev('document.querySelector(".account-trigger").click()'); await click('Profile')
    await wait(text('environment mismatch')); assert.equal(await ev(`${button('Change Avatar')}.disabled`), true)
    await ev('fixture.failure="get"'); await click('Retry'); await wait(text('Test load failure'))
    await ev('fixture.failure=""'); await click('Retry'); await wait(text('Saved portal avatar'))
    await logout()
    for (const id of [2, 3]) {
      await openProfile(id); await wait(text('Saved portal avatar'))
      assert.equal(await ev(`${button('Change Avatar')}.disabled`), true)
      assert.equal(await ev(`!!${button('Remove Avatar')}`), false)
      await logout()
    }
    await c('Page.navigate', { url: url + '?demo=profile' }); await wait('!!document.querySelector(".profile-avatar-image")')
    await selectFile(gif); await click('Preview in Portal'); await wait(text('Not saved'))
    assert.equal(await ev(`!!${button('Save Avatar')}`), false)
    assert.equal(await ev('fixture.calls.length'), 0)
    assert.equal(exceptions.length, 0, JSON.stringify(exceptions))
    console.log('PASS: missing/saved portal, original avatar, preview/discard, multipart bytes, reload, replace, server rejection, remove/cancel, uncertain write, environment/load retry, read-only and isolated demo.')
    await c('Browser.close').catch(() => {})
  } finally { ws?.close(); browser.kill(); server.close() }
}
test().catch(error => { console.error(error); process.exitCode = 1 })
