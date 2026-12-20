const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')

// Browser contract test: intercepted REST requests, no Spring/DB connection.
// The fixture records mutations and returns the same shapes as the business API.
async function test() {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-proxy-server'] })
  try {
    const page = await browser.newPage()
    page.setDefaultTimeout(8000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const url = 'http://chronix.localhost:4173/'
    await page.route(url + '**', route => {
      const file = new URL(route.request().url()).pathname
      return route.fulfill({ path: path.join(__dirname, '../dist', file === '/' ? 'index.html' : file) })
    })
    const requests = []
    const accounts = [], weeks = [], dates = [], history = []
    let archive, next = 10, nextAccount = 1, unavailable = true, rejectTicket = false, rejectPermanent = false
    const acct = () => accounts[0]
    const period = weekId => dates.filter(d => d.date.weekId === weekId)
    const sum = rows => rows.flatMap(d => d.tickets).reduce((s, t) => s + Math.round(Number(t.hours) * 100), 0)
    const money = cents => cents / 100
    const balance = () => history.reduce((s, t) => s + Math.round(Number(t.amount) * 100), 0)
    const append = (kind, amount, weekId = null) => history.unshift({ id: next++, kind,
      amount: money(amount), archiveId: weekId == null ? archive?.id : null, weekId, createdAt: '2026-12-19T00:00:00Z' })
    function statistics() {
      const daily = new Map()
      for (const d of dates) {
        if (!d.tickets.length) continue
        const row = daily.get(d.date.studyDate) ?? { date: d.date.studyDate, tickets: 0, cents: 0 }
        row.tickets += d.tickets.length
        row.cents += sum([d])
        daily.set(row.date, row)
      }
      const credit = archive?.completed ? sum(period(null)) : 0
      let running = credit
      const weekly = weeks.map(week => {
        const earned = sum(period(week.id)), fee = week.closed ? 1000 : 0
        running += earned - fee
        return { week, earned: money(earned), fee: money(fee), net: money(earned - fee), balance: money(running) }
      })
      const closed = weeks.filter(w => w.closed)
      return { learned: money(sum(dates)), activeDays: daily.size, tickets: dates.flatMap(d => d.tickets).length,
        totalWeeks: weeks.length, closedWeeks: closed.length,
        dailyAverage: money(daily.size ? Math.round(sum(dates) / daily.size) : 0),
        weeklyAverage: money(closed.length ? Math.round(closed.reduce((s, w) => s + sum(period(w.id)), 0) / closed.length) : 0),
        archiveCredit: money(credit), balance: money(balance()),
        daily: [...daily.values()].map(r => ({ date: r.date, tickets: r.tickets, earned: money(r.cents) })), weekly: weekly.reverse() }
    }
    await page.route('http://127.0.0.1:8080/api/**', async route => {
      const req = route.request(), method = req.method(), u = new URL(req.url())
      const p = u.pathname.split('/').filter(Boolean).slice(1)
      const body = req.postDataJSON()
      const respond = (value, status = 200) => route.fulfill({ status, headers: {
        'access-control-allow-origin': 'http://chronix.localhost:4173',
        'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS',
        'access-control-allow-headers': 'content-type,x-chronix-environment',
        'access-control-expose-headers': 'X-Chronix-Environment',
        'X-Chronix-Environment': 'prod',
      }, ...(status === 204 ? {} : { json: value }) })
      if (method === 'OPTIONS') return respond(null, 204)
      requests.push({ method, path: u.pathname + u.search, body })
      if (unavailable) return route.abort()
      if (p[0] === 'ranking') {
        const { learned, activeDays } = statistics()
        return respond(accounts.map(a => ({ ...a, learned, activeDays })))
      }
      if (p.length === 1) {
        if (method === 'GET') return respond(accounts)
        const a = { id: nextAccount++, ...body, status: 'ACTIVE', deletedOn: null }
        accounts.push(a)
        return respond(a, 201)
      }
      if (p.length === 2) {
        if (method === 'DELETE') Object.assign(acct(), { status: 'DELETED', deletedOn: '2026-12-19' })
        return respond(acct())
      }
      if (p[2] === 'permanent' && method === 'DELETE') {
        if (rejectPermanent) { rejectPermanent = false; return respond({ detail: 'Test deletion conflict' }, 409) }
        const index = accounts.findIndex(a => a.id === Number(p[1]) && a.status === 'DELETED')
        if (index < 0) return respond({ detail: 'Not permitted' }, 403)
        accounts.splice(index, 1)
        return respond(null, 204)
      }
      if (p[2] === 'archive') {
        if (method === 'PUT') { archive = { id: 2, completed: false, ...archive, ...body }; return respond(archive) }
        if (!archive) return respond({ detail: 'Not found' }, 404)
        if (method === 'POST' && !archive.completed) { archive.completed = true; append('ARCHIVE_CREDIT', sum(period(null))) }
        return respond(archive)
      }
      if (p[2] === 'storage') return respond({ balance: money(balance()), history })
      if (p[2] === 'statistics') return respond(statistics())
      if (p[2] === 'weeks') {
        if (method === 'GET') return respond(weeks)
        if (p.length === 3) {
          const w = { id: next++, weekNumber: weeks.length + 1, closed: false, ...body }
          weeks.push(w)
          return respond(w, 201)
        }
        const w = weeks.find(w => w.id === Number(p[3]))
        if (p[4] === 'close') {
          const charged = !w.closed
          if (charged) { w.closed = true; append('WEEKLY_FEE', -1000, w.id); if (balance() < 0) acct().status = 'DEAD' }
          return respond({ weekId: w.id, status: acct().status, balance: money(balance()), charged })
        }
        return respond(Object.assign(w, body))
      }
      if (p[2] === 'dates') {
        const weekId = u.searchParams.has('weekId') ? Number(u.searchParams.get('weekId')) : null
        if (p.length === 3) {
          if (method === 'GET') return respond(period(weekId).map(d => ({ ...d, tickets: d.tickets.map(t => ({ ...t, hours: Number(t.hours) })) })))
          const d = { id: next++, weekId, ...body }
          dates.push({ date: d, tickets: [] })
          return respond(d, 201)
        }
        const d = dates.find(d => d.date.id === Number(p[3]))
        const eligible = d.date.weekId !== null || archive?.completed
        if (p.length === 4) {
          if (method === 'PUT') return respond(Object.assign(d.date, body))
          if (eligible && sum([d])) append('ADJUSTMENT', -sum([d]), d.date.weekId)
          dates.splice(dates.indexOf(d), 1)
          return respond(null, 204)
        }
        if (rejectTicket) { rejectTicket = false; return respond({ detail: 'Test conflict: retry after checking data.' }, 409) }
        const before = sum([d])
        let ticket
        if (method === 'POST') { ticket = { id: next++, ...body }; d.tickets.push(ticket) }
        else {
          ticket = d.tickets.find(t => t.id === Number(p[5]))
          if (method === 'PUT') Object.assign(ticket, body)
          else d.tickets.splice(d.tickets.indexOf(ticket), 1)
        }
        if (eligible && sum([d]) !== before) append(method === 'POST' && d.date.weekId !== null ? 'WEEK_CREDIT' : 'ADJUSTMENT', sum([d]) - before, d.date.weekId)
        return method === 'DELETE' ? respond(null, 204) : respond(ticket, method === 'POST' ? 201 : 200)
      }
      throw Error('Unexpected request: ' + method + ' ' + u)
    })
    const button = name => page.getByRole('button', { name, exact: true })
    const click = name => button(name).click()
    const fill = (name, value) => page.locator('input[name="' + name + '"]').fill(value)
    const expectBalance = async value => {
      await page.waitForFunction(value => (document.querySelector('.balance-total b')?.textContent ?? Array.from(document.querySelectorAll('dt')).find(dt => dt.textContent === 'Current balance')?.nextElementSibling?.textContent) === value, value)
    }
    const range = async name => {
      await fill('start', '2026-12-06')
      await fill('end', '2026-12-01')
      await page.locator('dialog').getByRole('button', { name, exact: true }).click()
      await page.locator('dialog').waitFor({ state: 'detached' })
    }
    const addDate = async date => { await click('Add date'); await fill('date', date); await click('Create date'); await page.locator('dialog').waitFor({ state: 'detached' }) }
    const addTicket = async (name, hours) => { await click('+ Add ticket'); await fill('name', name); await fill('hours', hours); await click('Save ticket'); await page.locator('dialog').waitFor({ state: 'detached' }) }
    await page.addInitScript(() => localStorage.setItem('chronix.v2.local', 'legacy sentinel (not valid JSON)'))
    await page.goto(url)
    await page.getByText('Unable to load Chronix', { exact: true }).waitFor()
    unavailable = false
    await click('Try again')
    await click('Create profile')
    await page.locator('#profile-name').fill('1234567890123456')
    await page.getByText('Profile name must be at most 15 characters.', { exact: true }).waitFor()
    assert(await button('Create profile').isDisabled())
    await page.locator('#profile-name').fill('123456789012345')
    assert(await button('Create profile').isEnabled())
    await page.locator('#profile-name').fill('Delete38')
    await click('Create profile')
    await click('Login')
    await click('Cancel')
    await page.locator('.account-trigger').click()
    await click('Profile')
    await click('Delete Account')
    await click('Yes')
    await page.getByRole('table', { name: 'Profile ranking' }).getByText('DELETED', { exact: true }).waitFor()
    await click('Login')
    await page.getByText('View history only', { exact: true }).waitFor()
    await page.locator('.account-trigger').click()
    await click('Log out')
    await click('Create profile')
    await page.locator('#profile-name').fill(' delete38 ')
    assert(await button('Create profile').isDisabled())
    await click('Cancel')
    await click('Login')
    await page.locator('.account-trigger').click()
    await click('Profile')
    await click('Permanently Delete Account')
    await click('Cancel')
    assert.equal(requests.filter(r => r.path.endsWith('/permanent')).length, 0)
    await click('Permanently Delete Account')
    rejectPermanent = true
    await click('Delete Permanently')
    await page.getByText('Test deletion conflict', { exact: true }).waitFor()
    assert.equal(acct().status, 'DELETED')
    await click('Delete Permanently')
    await page.getByRole('heading', { name: 'Welcome to Chronix.' }).waitFor()
    assert.equal(accounts.length, 0)
    await page.reload()
    await click('Create profile')
    await page.locator('#profile-name').fill(' delete38 ')
    assert(await button('Create profile').isEnabled())
    await click('Create profile')
    await page.getByRole('button', { name: 'Login', exact: true }).waitFor()
    assert.notEqual(acct().id, 1)
    // Reset only the intercepted fixture for the second independent scenario.
    accounts.length = 0
    await page.reload()
    await click('Create profile')
    await page.locator('#profile-name').fill('Integration38')
    await click('Create profile')
    await click('Login')
    await range('Create Archive')
    await addDate('2026-12-10')
    // API conflict must not close the editing dialog or create a ticket.
    await click('+ Add ticket')
    await fill('name', 'Archive SQL')
    await fill('hours', '0')
    assert(await button('Save ticket').isDisabled())
    await fill('hours', '8,00')
    rejectTicket = true
    await click('Save ticket')
    await page.getByText('Test conflict: retry after checking data.').waitFor()
    assert.equal(dates[0].tickets.length, 0)
    await click('Save ticket')
    await page.locator('dialog').waitFor({ state: 'detached' })
    await expectBalance('0.0 h')
    assert.equal(dates[0].tickets[0].hours, '8.00')
    await click('Edit date')
    await fill('date', '2026-12-11')
    await click('Save date')
    await page.locator('dialog').waitFor({ state: 'detached' })
    await addTicket('Temporary ticket', '0.01')
    await page.locator('.tickets li').filter({ hasText: 'Temporary ticket' }).getByRole('button', { name: 'Delete' }).click()
    await click('Yes')
    await page.locator('dialog').waitFor({ state: 'detached' })
    assert.equal(dates[0].tickets.length, 1)
    await page.getByRole('button', { name: /Learning dates/ }).click()
    await addDate('2026-12-12')
    await click('Delete date')
    await click('Yes')
    await page.locator('dialog').waitFor({ state: 'detached' })
    assert.equal(dates.length, 1)
    await click('Complete Archive')
    await click('Yes')
    await expectBalance('8.0 h')
    await click('New week')
    await range('Create week')
    await addDate('2026-12-11')
    await addTicket('Challenge SQL', '2.00')
    await expectBalance('10.0 h')
    await click('Close week')
    await click('No')
    await expectBalance('10.0 h')
    await click('Close week')
    await click('Yes')
    await click('Done')
    await expectBalance('0.0 h')
    assert.equal(acct().status, 'ACTIVE')
    assert.equal(history.filter(h => h.kind === 'WEEKLY_FEE').length, 1)
    await click('Statistics')
    await page.getByRole('table', { name: 'Daily report' }).getByText('10.0 h').waitFor()
    await click('Ranking')
    await page.getByRole('table', { name: 'Profile ranking' }).getByText('Integration38').waitFor()
    await click('Challenge')
    await page.locator('.day-card').click()
    await click('Edit')
    await fill('hours', '1.99')
    await click('Save changes')
    await page.locator('dialog').waitFor({ state: 'detached' })
    await expectBalance('-0.01 h')
    assert.equal(acct().status, 'ACTIVE')
    await page.getByRole('button', { name: /Learning dates/ }).click()
    await click('New week')
    await range('Create week')
    await click('Close week')
    await click('Yes')
    await page.getByText('Challenge failed', { exact: true }).waitFor()
    await click('View history')
    await expectBalance('-10.01 h')
    assert.equal(acct().status, 'DEAD')
    await click('Storage')
    assert.equal(await page.getByRole('table', { name: 'Storage transactions' }).getByText(/Adjustment/).count(), 1)
    assert.equal(await page.getByRole('table', { name: 'Storage transactions' }).getByText(/Week fee/).count(), 2)
    assert.equal(await page.evaluate(() => localStorage.getItem('chronix.v2.local')), 'legacy sentinel (not valid JSON)')
    await page.reload()
    await click('Login')
    await page.getByText('View history only', { exact: true }).waitFor()
    assert.equal(await button('New week').count(), 0)
    await page.locator('.account-trigger').click()
    await click('Profile')
    assert.equal(await button('Permanently Delete Account').count(), 0)
    assert.equal(await page.evaluate(() => localStorage.getItem('chronix.v2.local')), 'legacy sentinel (not valid JSON)')
    const writes = requests.filter(r => r.method !== 'GET')
    assert.equal(writes.filter(r => r.path.endsWith('/close')).length, 2)
    assert(writes.some(r => r.method === 'PUT' && /\/dates\/\d+$/.test(r.path)))
    assert(writes.some(r => r.method === 'POST' && r.path.includes('?weekId=')))
    assert(writes.some(r => r.method === 'DELETE' && /\/dates\/\d+\/tickets\/\d+$/.test(r.path)))
    assert(writes.some(r => r.method === 'DELETE' && /\/dates\/\d+$/.test(r.path)))
    assert(writes.some(r => r.method === 'DELETE' && r.path === '/api/accounts/1'))
    assert.deepEqual(errors, [])
    console.log('REST browser contract passed: recovery, registration, archive, entries, close outcomes, reports, persistence and isolation')
  } finally {
    await browser.close()
  }
}
test().catch(error => { console.error(error); process.exitCode = 1 })
