# Frontend verification

Run from `frontend/` in PowerShell after installing dependencies.

```powershell
npm.cmd run lint
npm.cmd run build
node --experimental-strip-types --test tests/reports.test.mjs tests/ranking-name.test.mjs
```

| Check | Scope |
| --- | --- |
| [reports.test.mjs](../tests/reports.test.mjs) | Node tests of demo reporting math and ranking |
| [ranking-name.test.mjs](../tests/ranking-name.test.mjs) | Ranking display limit: short, 15-character and longer names; Unicode grapheme boundaries |
| [ranking-layout.cjs](../tests/ranking-layout.cjs) | Chrome preview check of one-line profile names and isolated horizontal scrolling on Login and Statistics |
| [profile-name-layout.cjs](../tests/profile-name-layout.cjs) | Chrome preview check of one-line Profile details at desktop/mobile widths with 15 wide characters |
| [archive.cjs](../tests/archive.cjs) | Chrome preview checks of profile history, validation, responsive cards, completion and recovery |
| [challenge.cjs](../tests/challenge.cjs) | Chrome preview checks of weeks, fees, read-only history and invalid data |
| [api-integration.cjs](../tests/api-integration.cjs) | Chrome with intercepted REST requests; normal mode, failure retry, server errors, account lifecycle, entries, close outcomes, reports, legacy isolation |

The browser tests need the Playwright Node module and installed Chrome (Playwright is not declared in package.json). Use a local test setup with Playwright available on the Node module path. All three default to the built dist files. The preview suites also accept TEST_URL for a running frontend. The REST contract suite intercepts requests; it never connects to the real backend/database.

```powershell
node -p "require.resolve('playwright')"
node tests/archive.cjs
node tests/challenge.cjs
node tests/api-integration.cjs
node tests/ranking-layout.cjs
node tests/profile-name-layout.cjs
```

A successful build does not verify runtime behavior. A successful browser contract fixture does not verify the server/database. Follow the [real-mode manual acceptance cases](API_INTEGRATION.md#acceptance-and-manual-verification) with both servers running. Record actual results and any unavailable checks. Use only disposable local records.

## Live integration test (TECHR-40)

Follow the [isolated test setup](../../backend/docs/PHASE_5_4_TESTING.md#browser-end-to-end)
before executing tests/live-integration.cjs. This test connects to the real backend
on 8081 and checks its database identity; it never substitutes API fixtures.
