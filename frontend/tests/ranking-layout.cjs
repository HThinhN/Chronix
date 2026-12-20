const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')

// Disposable demo data; never connect to the backend or real browser history.
async function test() {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-proxy-server'] })
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    const url = 'http://localhost:5173/'
    await page.route(url + '**', route => {
      const file = new URL(route.request().url()).pathname
      return route.fulfill({ path: path.join(__dirname, '../dist', file === '/' ? 'index.html' : file) })
    })
    const names = ['ComposeTest', 'WWWWWWWWWWWWWWW', 'ComposeDeveloper']
    await page.addInitScript(names => {
      localStorage.setItem('chronix.v2.preview', JSON.stringify(names.map((name, index) => ({
        id: `ranking-test-${index}`, name, status: index === 0 ? 'ACTIVE' : 'DEAD',
        avatar: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
        activeDays: 3 - index, learningMinutes: 180 - index * 60,
      }))))
    }, names)
    await page.goto(url + '?demo=login')
    async function verifyLayout(screen) {
      const labels = page.locator('.login-person .profile-name')
      await labels.first().waitFor()
      assert.deepEqual(await labels.allTextContents(), ['ComposeTest', 'WWWWWWWWWWWWWWW', 'ComposeDevelope'])
      assert.deepEqual(await labels.evaluateAll(items => items.map(item => item.title)), names)
      for (const width of [1366, 1051, 768, 390, 320]) {
        await page.setViewportSize({ width, height: 768 })
        const valid = await labels.evaluateAll(items => items.every(item => {
          const range = document.createRange()
          range.selectNodeContents(item)
          const rect = range.getBoundingClientRect()
          const cell = item.closest('th').getBoundingClientRect()
          return range.getClientRects().length === 1
            && rect.left >= cell.left - 1 && rect.right <= cell.right + 1
            && item.scrollWidth <= item.clientWidth + 1
            && getComputedStyle(item).textOverflow !== 'ellipsis'
        }))
        assert(valid, `${screen}: clipped, wrapped or overlapping name at ${width}px`)
        const isolatedScroll = await page.locator('.ranking-scroll').evaluate(scroll =>
          scroll.getBoundingClientRect().width <= scroll.parentElement.clientWidth + 1
          && scroll.scrollWidth >= scroll.clientWidth
          && getComputedStyle(scroll).overflowX === 'auto')
        assert(isolatedScroll, `${screen}: ranking should scroll independently at ${width}px`)
      }
      await page.setViewportSize({ width: 1366, height: 768 })
    }
    await verifyLayout('Login')
    await page.getByRole('button', { name: 'Login', exact: true }).click()
    await page.getByRole('button', { name: 'Statistics', exact: true }).click()
    await page.getByRole('button', { name: 'Ranking', exact: true }).click()
    await verifyLayout('Statistics')
    console.log('PASS: one-line ranking names, 15-character limit, full-name tooltip and isolated scrolling.')
  } finally {
    await browser.close()
  }
}
test().catch(error => { console.error(error); process.exitCode = 1 })
