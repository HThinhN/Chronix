import assert from 'node:assert/strict'
import { api, origin, preflight, unique, range, date, ticket, statement } from './live-test-helpers.mjs'

await preflight()
const names = [unique('race-A'), unique('race-B')]
const registration = await Promise.all(names.map(name => fetch(origin + '/api/accounts', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }),
  signal: AbortSignal.timeout(20000),
})))
assert.deepEqual(registration.map(r => r.status).sort(), [201, 409])
const account = await registration.find(r => r.status === 201).json()
const path = '/accounts/' + account.id
console.log('Disposable concurrent-test profile:', account.name)
await api('PUT', path + '/archive', range)
const day = await api('POST', path + '/dates', date, 201)
await api('POST', path + '/dates/' + day.id + '/tickets', ticket('10.00'), 201)
await Promise.all(Array.from({ length: 4 }, () => api('POST', path + '/archive/complete')))
const first = await statement(path, 10, 0)
assert.equal(first.history.filter(r => r.kind === 'ARCHIVE_CREDIT').length, 1)
const week = await api('POST', path + '/weeks', range, 201)
const close = id => Promise.all(Array.from({ length: 4 }, () => api('POST', path + '/weeks/' + id + '/close')))
const zero = await close(week.id)
assert.equal(zero.filter(r => r.charged).length, 1)
assert(zero.every(r => r.status === 'ACTIVE' && Number(r.balance) === 0))
await statement(path, 0, 1)
const next = await api('POST', path + '/weeks', range, 201)
const fatal = await close(next.id)
assert.equal(fatal.filter(r => r.charged).length, 1)
assert(fatal.every(r => r.status === 'DEAD' && Number(r.balance) === -10))
await statement(path, -10, 2)
assert.equal((await api('GET', path)).status, 'DEAD')
assert((await api('GET', path + '/weeks')).every(w => w.closed))
console.log('Concurrent registration, completion and close PASS; retained fixture:', account.name)
