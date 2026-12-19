# Phase 5.4 — TECHR-40 integration and release verification

TECHR-40 adds repeatable live verification of React, Spring Boot, and PostgreSQL.
It does not change the product rules and does not migrate browser data.
Release approval requires the real database and owner checks below, not only mock tests.

## Isolated Windows test setup

Prerequisites: PostgreSQL 18 listening on localhost:5432, JDK 21, Node 22.12+,
the test role/database/password from [backend setup](../README.md), and no ACTIVE
profile in chronix_test. Keep real profiles in chronix. Do not reset either database.

From backend/ in a PowerShell terminal:

~~~powershell
.\mvnw.cmd test
.\scripts\run-test-server.ps1
~~~

The second command starts only the test backend on port 8081. Confirm
[health](http://127.0.0.1:8081/actuator/health) is UP and
[identity](http://127.0.0.1:8081/actuator/info) contains chronixTest.database =
chronix_test and chronixTest.user = chronix_test_app. The identity is taken from
the actual PostgreSQL connection and is exposed only in the e2e profile.
If either differs, stop the server. Do not run mutations.

In another terminal from backend/:

~~~powershell
$env:CHRONIX_TEST_RUN = '1'
node scripts/live-business-tests.mjs
node scripts/live-concurrency-tests.mjs
~~~

Both tests create uniquely named disposable profiles and retain terminal history
on success. They refuse to begin when an ACTIVE profile already exists. If a test
fails mid-flow, inspect its printed test name, then explicitly finish or soft-delete
only that disposable profile through the test UI/Swagger before rerunning.
Never delete a personal profile or truncate tables. Use one test at a time.

Copy the TECHR40-rules-... profile name printed by the first script. Stop the
test server with Ctrl+C in its own terminal and restart with run-test-server.ps1.
Then run in the second terminal:

~~~powershell
node scripts/live-persistence-tests.mjs TECHR40-rules-REPLACE
~~~

Replace the final argument with the exact printed name. Expect persisted dates,
tickets, closed weeks, DEAD status, -10.01 h balance and two weekly fees.
The verification script itself is read-only; the restart is the operator's step.
Inspect Swagger at http://127.0.0.1:8081/swagger-ui.html if needed.

## Browser end-to-end

Stop any frontend using port 5173 first. In a dedicated frontend/ terminal:

~~~powershell
$env:VITE_API_BASE_URL = 'http://127.0.0.1:8081'
npm.cmd run dev -- --host localhost --port 5173 --strictPort
~~~

Open http://localhost:5173/ with the test backend running and its identity
confirmed. Do not use demo URLs. The normal 8080 backend is not used.
For automated Chrome verification, use a separate frontend/ terminal:

~~~powershell
$env:CHRONIX_TEST_RUN = '1'
node -p "require.resolve('playwright')"
node tests/live-integration.cjs
~~~

Playwright and Chrome are required for the browser script (per
[frontend testing](../../frontend/docs/TESTING.md)); if unavailable, do the
manual cases instead. Browser test forwards actual requests, not fake responses,
and aborts API requests to any origin other than the test backend. It checks zero
balance, negative correction, fatal close, reports, a fresh browser session, and
legacy local storage isolation. Stop test terminals after verification; remove
temporary session variables using Remove-Item Env:CHRONIX_TEST_RUN and
Remove-Item Env:VITE_API_BASE_URL where set. Normal startup uses port 8080.

## Acceptance checklist

| ID | Workflow | Expected | Owner |
| --- | --- | --- | --- |
| 01 | Run Maven tests, start test server, check health and identity. | 27 tests pass; UP; correct DB and user. | |
| 02 | Run live business tests. | Validation errors, one active profile, reverse range, credit only after Archive completion, correct reports and read-only states. | |
| 03 | Run live concurrency tests. | One registration succeeds; others conflict; one credit and one charge per period even with parallel requests; zero ACTIVE, negative DEAD. | |
| 04 | Stop/restart test server, run persistence verifier. | Test fixture retained with exact amounts and statuses. | |
| 05 | Run live browser test or [manual acceptance cases](../../frontend/docs/API_INTEGRATION.md#acceptance-and-manual-verification) against port 8081. | Real UI/API/database data agree; legacy local storage untouched. | |
| 06 | Stop only test backend, reload test UI, restart backend and click Try again. | Error shown, no mock fallback; recovery loads server profiles. | |
| 07 | Run frontend lint/build, report tests and available Chrome contract/preview tests. | No regression. | |

## Recorded implementation checks (2026-12-19)

- Frontend lint/build and six report unit tests: PASS.
- Fifteen independent Java API tests: PASS (including recompilation after guards).
- Full Maven run: 27 tests attempted, 15 passed, 12 database tests failed during
  initialization because PostgreSQL connection was refused/timed out in the agent
  execution environment. Owner's PowerShell showed PostgreSQL accepting
  connections; authentication and real test DB connectivity remain unverified.
- New JavaScript and PowerShell syntax checks: PASS. Missing opt-in guard: PASS.
- Chrome contract/live runs: pending; Playwright was not available on the agent's
  Node module path. Real database, concurrency and restart checks remain pending.
- No personal database records were changed by these checks. No release or closure
  is approved until the owner completes the pending checks.
