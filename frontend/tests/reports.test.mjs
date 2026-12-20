import test from 'node:test'
import assert from 'node:assert/strict'
import { rankProfiles, summarize } from '../src/utils/reports.ts'

const base = { activeDays: 0, learningMinutes: 0, status: 'ACTIVE' }
const day = (date, ...values) => ({ date, tickets: values.map(hundredths => ({ hundredths })) })
const archive = { completed: true, days: [day('2026-01-01', 200, 50)] }
const week = (value, closed = true) => ({ closed, days: [day('2026-01-02', value)] })

test('empty records have zero averages and no fees', () => {
  const { report, balance } = summarize(base)
  assert.deepEqual([balance, report.dailyAverage, report.weeklyAverage, report.fees], [0, 0, 0, 0])
})

test('unfinished archive counts as learning only', () => {
  const p = summarize({ ...base, archive: { ...archive, completed: false } })
  assert.deepEqual([p.balance, p.report.learned, p.report.tickets], [0, 250, 2])
  assert.equal(summarize({ ...base, archive }).balance, 250)
})

test('merge duplicate dates, skip empty dates and exclude open weeks from weekly average', () => {
  const open = { closed: false, days: [day('2026-01-01', 25), day('2026-01-03')] }
  const p = summarize({ ...base, archive, weeks: [week(1000), week(800), open] })
  assert.equal(p.activeDays, 2)
  assert.deepEqual(p.report.daily.map(d => [d.count, d.earned]), [[2, 1800], [3, 275]])
  assert.equal(p.report.dailyAverage, 1038)
  assert.equal(p.report.weeklyAverage, 900)
  assert.deepEqual(p.report.weekly.map(w => w.balance), [250, 50, 75])
})

test('closed week edits and deletion recalculate all balances without extra charges', () => {
  const p = { ...base, archive, weeks: [week(750), week(10, false)] }
  assert.equal(summarize(p).balance, 10)
  p.weeks[0].days = []
  for (let i = 0; i < 2; i++) {
    const result = summarize(p)
    assert.deepEqual(result.report.weekly.map(w => w.balance), [-750, -740])
    assert.equal(result.report.fees, 1000)
    assert.equal(result.status, 'ACTIVE')
    assert.equal(result.report.tickets, 3)
  }
})

test('retain legacy opening balance and hundredths', () => {
  const p = summarize({ ...base, balanceMinutes: 60, archive, weeks: [week(651)] })
  assert.equal(p.balance, 1)
  assert.equal(p.report.learned, 901)
})

test('rank all statuses without changing the login selection order', () => {
  const profiles = ['ACTIVE', 'DEAD', 'DELETED'].map((status, i) =>
    ({ status, learningMinutes: i === 2 ? 50 : 100, activeDays: i }))
  assert.deepEqual(rankProfiles(profiles).map(p => p.status), ['DEAD', 'ACTIVE', 'DELETED'])
  assert.equal(profiles[0].status, 'ACTIVE')
})
