import assert from 'node:assert/strict'
import { api, preflight, statement } from './live-test-helpers.mjs'

// Run after stopping and restarting only the test backend.
// Select the exact disposable rules fixture printed by live-business-tests.mjs.
const name = process.argv[2]
assert.match(name ?? '', /^TECHR40-rules-[a-f0-9]{8}$/)
const directory = await preflight({ requireInactive: false })
const account = directory.find(a => a.name === name)
assert(account, 'The expected test fixture is missing after restart.')
assert.equal(account.status, 'DEAD')
const path = '/accounts/' + account.id
const archive = await api('GET', path + '/archive')
assert.equal(archive.completed, true)
const archiveDays = await api('GET', path + '/dates')
assert.equal(archiveDays.length, 1)
assert.equal(Number(archiveDays[0].tickets[0].hours), 8)
const weeks = await api('GET', path + '/weeks')
assert.equal(weeks.length, 2)
assert(weeks.every(w => w.closed))
const challengeDays = await api('GET', path + '/dates?weekId=' + weeks[0].id)
assert.equal(Number(challengeDays[0].tickets[0].hours), 1.99)
await statement(path, -10.01, 2)
const stats = await api('GET', path + '/statistics')
assert.equal(stats.activeDays, 1)
assert.equal(Number(stats.learned), 9.99)
assert.equal(Number(stats.balance), -10.01)
assert((await api('GET', '/ranking')).some(r => r.id === account.id && r.status === 'DEAD'))
console.log('Persisted fixture verified:', name)
