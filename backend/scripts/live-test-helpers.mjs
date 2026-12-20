import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

export const origin = 'http://127.0.0.1:8081'
export const range = { startDate: '2026-12-06', endDate: '2026-12-01' }
export const date = { studyDate: '2026-12-11' }
export const ticket = (hours, name = 'SQL') => ({ name, hours })
export const unique = label => 'T40' + label.slice(0, 4) + '-' + randomUUID().slice(0, 7)
export async function api(method, path, body, expected = 200) {
  const response = await fetch(origin + '/api' + path, {
    method, signal: AbortSignal.timeout(20000),
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  })
  assert.equal(response.status, expected, method + ' ' + path + ' returned ' + response.status)
  return response.status === 204 ? undefined : response.json()
}
export async function preflight({ requireInactive = true } = {}) {
  assert.equal(process.env.CHRONIX_TEST_RUN, '1', 'Start the dedicated test server and set CHRONIX_TEST_RUN=1.')
  const identity = await fetch(origin + '/actuator/info', { signal: AbortSignal.timeout(15000) })
  assert.equal(identity.status, 200, 'Dedicated test server identity must be available.')
  assert.deepEqual((await identity.json()).chronixTest, { database: 'chronix_test', user: 'chronix_test_app' })
  const accounts = await api('GET', '/accounts')
  if (requireInactive) assert(!accounts.some(a => a.status === 'ACTIVE'), 'Test database has an ACTIVE profile; stop without modifying it.')
  return accounts
}
export async function register(label) {
  return api('POST', '/accounts', { name: unique(label) }, 201)
}
export async function statement(path, value, fees) {
  const result = await api('GET', path + '/storage')
  assert.equal(Number(result.balance), value)
  assert.equal(result.history.filter(r => r.kind === 'WEEKLY_FEE').length, fees)
  return result
}
