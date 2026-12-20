import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveApiOrigin } from '../src/api/routing.ts'

for (const [mode, host, uiPort, apiPort] of [
  ['dev', 'chronix-dev', 5173, 8082], ['prod', 'chronix', 4173, 8080], ['e2e', null, 5174, 8081],
]) {
  test(`${mode}: direct native and same-origin Compose`, () => {
    const ui = `http://localhost:${uiPort}`
    assert.deepEqual(resolveApiOrigin(mode, ui, undefined, false), { origin: `http://127.0.0.1:${apiPort}`, originMatchesEnvironment: true })
    for (const page of [ui, `http://127.0.0.1:${uiPort}`, ...(host ? [`http://${host}`, `http://${host}.localhost:${uiPort}`] : [])]) {
      assert.deepEqual(resolveApiOrigin(mode, page, undefined, true), { origin: page, originMatchesEnvironment: true })
      assert.equal(resolveApiOrigin(mode, page, `http://127.0.0.1:${apiPort}`, true).originMatchesEnvironment, false)
    }
    if (host) assert.equal(resolveApiOrigin(mode, `http://${host}`, undefined, false).origin, `http://${host}`)
    for (const wrong of ['http://example.org', 'http://localhost:9999', `http://${host === 'chronix' ? 'chronix-dev' : 'chronix'}`]) {
      assert.equal(resolveApiOrigin(mode, wrong, undefined, true).originMatchesEnvironment, false)
    }
    assert.equal(resolveApiOrigin(mode, ui, 'http://127.0.0.1:9999', false).originMatchesEnvironment, false)
  })
}
