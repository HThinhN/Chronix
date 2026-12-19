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

## Follow-up live verification (2026-12-19)

- Owner reported Maven BUILD SUCCESS and confirmed test server health and identity.
- Agent independently checked the running instance in Chrome: actual database
  chronix_test, user chronix_test_app, and no accounts before the tests.
- Manual Swagger business workflow: registration plus 32 additional requests
  returned the expected status codes. Archive credit 8 h; 10 h before close;
  zero remained ACTIVE; editing a closed week to 1.99 h produced -0.01 h and
  remained ACTIVE; the second close changed status to DEAD and balance -10.01 h.
  Repeat closes returned charged=false. Two fees only. Duplicate date/name,
  invalid hours, and read-only DEAD/DELETED writes were rejected as expected.
- Two Swagger tabs submitted competing registration, Archive completion, and
  close requests. Registration returned 201/409; completion produced one credit;
  both zero and fatal closes returned one charged=true and one charged=false.
  Final race account balance -10 h, one credit, two weekly fees. The browser
  driver submitted both actions together; actual server-side overlap was not
  measured. The Node concurrency suite is still unrun.
- Disposable fixtures: TECHR40-manual-mxu7w5as (DEAD, id 111),
  TECHR40-manual-mxu7w5as-delete (DELETED, id 114),
  TECHR40-manual-mxu7w5as-raceA (DEAD, id 115). No ACTIVE test fixture remains.
- Restart verification and live frontend/error recovery remain pending. Existing
  frontend displayed non-test profiles, so no writes were attempted there.
  Agent CLI access to 8081 timed out, despite Chrome access working.

## Restart and real frontend follow-up (2026-12-19)

- After the owner reported restarting the test backend, verified database
  identity again and retrieved the three prior fixtures (ids 111, 114, 115).
  Profile 111 retained 9.99 h learned, 1 active day, 2 tickets, 2 closed weeks,
  8.00 h Archive credit and -10.01 h Storage. TC04 persistence: PASS.
- The test frontend directory matched the isolated backend. In Chrome, created
  disposable TECHR40-ui-mxu86tpy (id 117) and verified reserved-name rejection,
  reversed Archive period, date outside the period, zero-hours rejection,
  8 h Archive ticket with comma decimal, completion/unlock, 2 h Challenge
  ticket, cancel close, confirmed close at zero ACTIVE, daily report (1 day,
  2 tickets, 10 h), 1.99 h correction to -0.01 h while ACTIVE, second close to
  DEAD with -10.01 h, and Storage history with exactly two fees and one adjustment.
  Reloaded Login and selected both DEAD and DELETED profiles; both displayed
  read-only history. Backend GET confirmed the new E2E profile has DEAD status.
  Core TC05 live browser workflow: PASS. The automated Playwright script and
  explicit localStorage sentinel check were not run.
- No ACTIVE test profile remains. Actual backend stop/recovery (TC06) is
  still pending; normal frontend/personal database were not modified.

## Error recovery follow-up (2026-12-19)

- Owner stopped only backend test port 8081. Agent opened frontend at
  localhost:5173: "Unable to load Chronix", "Unable to reach Chronix API",
  and Try again were displayed; no preview or fabricated profile appeared.
- Owner restarted the test backend. Agent clicked Try again in the same
  browser tab. The loading state resolved into Login with all four test
  profiles and correct ranking/statuses. Logged into TECHR40-ui-mxu86tpy:
  DEAD and read-only, -10.01 h Storage, exactly two weekly fees and one
  adjustment retained. TC06: PASS.
- All seven primary verification groups now have positive manual/automated
  evidence. Supplemental Node live script executions, automated Chrome
  suites and explicit legacy localStorage sentinel remain unverified in the
  current agent environment; server-side concurrency overlap was not measured.
  No release, push or merge was performed.
