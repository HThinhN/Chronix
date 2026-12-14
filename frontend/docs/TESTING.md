# Frontend verification

## Overview

Run checks from the repository's `frontend/` directory in PowerShell. Use the Node and npm setup in the [frontend README](../README.md). The Phase 4 frontend can run without PostgreSQL.

## Business rules

Protect profile isolation, manual completion, one fee per closed week, the zero-balance boundary and read-only history. Compare gross learning time with available Storage separately. Use the feature guides below as acceptance cases for the future API.

## Component structure

| Check | Scope |
| --- | --- |
| [reports.test.mjs](../tests/reports.test.mjs) | Node tests of summaries, history edits, opening balances and ranking |
| [archive.cjs](../tests/archive.cjs) | Browser checks of profiles, validation, responsive cards, completion, demo isolation and recovery |
| [challenge.cjs](../tests/challenge.cjs) | Browser checks of weeks, fees, read-only history and invalid saved records |

## Data flow

The Node suite passes raw fixtures to reporting functions. The browser suites launch Chrome through Playwright in isolated contexts. By default they fulfill requests from the built dist directory. Setting TEST_URL points them at a running frontend instead. Avoid using a browser with personal records for manual deletion or invalid-data checks.

## Validation rules

A passing build verifies compilation and bundling. It does not establish correct browser behavior. Record each command, environment, pass or failure, and any skipped checks. Verify fixes against both their expected result and an invalid input.

## Edge cases

The two browser suites require the Playwright Node module and installed Chrome. Playwright is not declared in package.json. The scripts also contain pre-Phase 4 Storage assertions that read a generic dd element. The dashboard now has several such fields and renders Current balance in `.balance-total b`. Check the displayed balance manually if those assertions fail. Keep the suite failure visible until selectors are updated and rerun.

## Testing instructions

1. After installing dependencies, run these independent checks. Expect zero exit codes and all report tests passing.

   ```powershell
   npm.cmd run lint
   npm.cmd run build
   node --test tests/reports.test.mjs
   ```

2. If Playwright resolves and Chrome is installed, run the browser suites against the build. For a live server set `$env:TEST_URL = 'http://localhost:5173/'` first, including the trailing slash. Use the actual Vite port.

   ```powershell
   node -p "require.resolve('playwright')"
   node tests/archive.cjs
   node tests/challenge.cjs
   ```

3. Run `npm.cmd run dev` and use a fresh private session per scenario. Follow the numbered instructions in each guide.

| Scenario | Expected result |
| --- | --- |
| [Profile](PROFILE.md) | Deleted names stay reserved and history stays readable |
| [Archive](ARCHIVE.md) | A duplicate date is rejected and editing 1.5 h to 0.75 h leaves 7.25 h |
| [Challenge](CHALLENGE.md) | Zero stays ACTIVE, a negative edit stays ACTIVE, a negative close causes DEAD |
| [Storage](STORAGE.md) | Editing Week 01 updates Week 02 without an extra fee |
| [Statistics](STATISTICS.md) | A shared date is counted once and both rankings agree |
| [Persistence](LOCAL_STORAGE.md) | Demo edits stay isolated and malformed records block writes |

4. Repeat the ranking check at desktop and narrow widths. Verify rank numbers stay intact, names do not split mid-word and reports remain navigable.
