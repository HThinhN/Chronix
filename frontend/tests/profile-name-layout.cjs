const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')

// Disposable demo data; no backend access or changes to existing profiles.
async function test() {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--no-proxy-server'] })
  try {
    for (const name of ['ZeroX', 'ComposeTest', 'WWWWWWWWWWWWWWW']) {
      const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
      const url = 'http://localhost:5173/'
      try {
        await page.route(url + '**', route => {
          const file = new URL(route.request().url()).pathname
          return route.fulfill({ path: path.join(__dirname, '../dist', file === '/' ? 'index.html' : file) })
        })
        await page.addInitScript(name => {
          localStorage.setItem('chronix.v2.preview', JSON.stringify([{
            id: 'profile-layout-test', name, status: 'ACTIVE', activeDays: 1, learningMinutes: 60,
            avatar: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
          }]))
        }, name)
        await page.goto(url + '?demo=profile')
        const label = page.locator('.profile-details .identity b')
        await label.waitFor()
        assert.equal(await label.textContent(), name)
        assert.equal(await label.getAttribute('title'), name)
        for (const width of [1920, 1366, 1051, 801, 768, 390, 320, 1366]) {
          await page.setViewportSize({ width, height: 768 })
          await page.waitForFunction(() => {
            const element = document.querySelector('.profile-details .identity b')
            const range = document.createRange()
            range.selectNodeContents(element)
            const box = element.getBoundingClientRect()
            const text = range.getBoundingClientRect()
            const identity = element.closest('.identity').getBoundingClientRect()
            const metrics = document.querySelector('.profile-details dl').getBoundingClientRect()
            return range.getClientRects().length === 1 && text.left >= box.left - 1
              && text.right <= box.right + 1 && text.right <= identity.right + 1
              && (window.innerWidth <= 800 || text.right <= metrics.left)
              && getComputedStyle(element).textOverflow !== 'ellipsis'
          }, undefined, { timeout: 3000 })
          assert.equal(await label.textContent(), name, `Name changed at ${width}px`)
        }
      } finally { await page.close() }
    }
    console.log('PASS: Profile names fit one line at every tested width, including 15 wide characters.')
  } finally { await browser.close() }
}
test().catch(error => { console.error(error); process.exitCode = 1 })
