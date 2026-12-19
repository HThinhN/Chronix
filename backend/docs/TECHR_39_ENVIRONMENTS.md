# TECHR-39: Local environment separation

Two user-facing environments and an isolated automated test environment:

| Environment | Git source | Spring profile | Backend | Frontend | Database / login |
| --- | --- | --- | --- | --- | --- |
| DEV | dev / TECHR-* | dev (default) | 8082 | 5173, Vite | chronix_dev / chronix_dev_app |
| PROD | main after approval | prod | 8080 | 4173, built frontend | chronix / chronix_app |
| TEST | current task | test (Maven), e2e (live) | random (Maven), 8081 (live) | 5174 (live) | chronix_test / chronix_test_app |

All addresses are loopback only. Keep existing data in chronix and chronix_test.
DEV starts with a separate empty database; use disposable data there.
Do not create manual profiles in chronix_test; an ACTIVE account there blocks
tests by design. Existing active profiles are never automatically deleted.

## Setup

Use the updated [backend setup](../README.md) to create missing database objects,
set the new DEV role password and save it separately. No existing passwords,
database names, or data need to change.

## Start DEV

From backend/ in one terminal:
~~~powershell
.\mvnw.cmd spring-boot:run
~~~
Check http://127.0.0.1:8082/actuator/info for chronix.environment=dev,
database=chronix_dev, user=chronix_dev_app.

From frontend/ in another terminal:
~~~powershell
npm.cmd run dev
~~~
Open http://chronix-dev/ (TECHR-42 short URL requires local proxy; chronix-dev.localhost:5173 and localhost:5173 remain available). The tab title is Chronix [DEV].

## Start PROD

Use a separate checkout of approved main before using real data.
Back up chronix before upgrades/migrations (do not overwrite an existing backup).
From backend/:
~~~powershell
.\mvnw.cmd "-Dspring-boot.run.profiles=prod" spring-boot:run
~~~
Check http://127.0.0.1:8080/actuator/info for chronix.environment=prod,
database=chronix, user=chronix_app.
From frontend/:
~~~powershell
npm.cmd ci
npm.cmd run build
npm.cmd run preview
~~~
Open http://chronix/ (TECHR-42 short URL requires local proxy; chronix.localhost:4173 and localhost:4173 remain available). Vite preview is a local check of the built
frontend, not the final deployment server. Do not use a task branch for real data.

## TEST

Run Maven tests from backend/ with .\mvnw.cmd test. For live checks, use
[Phase 5.4](PHASE_5_4_TESTING.md): run-test-server.ps1 and npm.cmd run dev:e2e.
The latter uses http://localhost:5174/ and Chronix [E2E].
Do not reuse DEV or PROD for automated tests.

## Safety checks

- Spring resolves exactly one recognized environment profile. Before Flyway
  migrates, it checks both actual PostgreSQL connections (application and Flyway)
  for the expected database and current user; mismatch prevents startup.
- Vite mode sets the expected API environment; requests carry X-Chronix-Environment.
  Backend rejects conflicting headers before controller execution; each
  environment's CORS policy allows only its own frontend origins, including the
  matching named hostname introduced by [TECHR-42](TECHR_42_LOCAL_URLS.md).
  This is accident prevention, not authentication or authorization.
- The frontend requires matching response headers. Avoid legacy running
  servers and remove obsolete VITE_API_BASE_URL overrides before starting.
- Separate roles and databases preserve data boundaries; never use postgres
  administrator credentials in the application.
- No Docker changes in this ticket. The Deployment phase will use Docker
  Compose to start/manage frontend, backend and PostgreSQL together, with
  persistent storage and isolated environment configuration.

## Acceptance checklist

| ID | Check | Expected | Owner |
| --- | --- | --- | --- |
| 01 | Create only missing DEV DB/login; start DEV and inspect actuator/info | dev / chronix_dev / chronix_dev_app | |
| 02 | Register a uniquely named disposable ACTIVE profile in DEV and reload | data persists; PROD account list unchanged | |
| 03 | With DEV ACTIVE, run Maven tests against chronix_test (no ACTIVE test profile) | tests pass; DEV remains ACTIVE | |
| 04 | Send POST with X-Chronix-Environment: prod to DEV API | HTTP 409 before registration; no new account | |
| 05 | Start DEV with a test URL/login override (test DB only) | startup fails before migrations | |
| 06 | Build/preview approved PROD, check identity and list (read only) | prod / chronix / chronix_app; existing records intact | |
| 07 | Run E2E server and frontend on 8081/5174 | e2e / chronix_test / chronix_test_app | |

Clean up only the uniquely named DEV profile through normal soft deletion and
(if desired) permanent deletion after confirmation. Never reset databases.

## Repeatable failure checks

Run after DEV startup and identity verification. The following POST against
DEV deliberately uses a PROD header; it must return 409, and a read-only
GET must not contain TECHR39-mismatch.

~~~powershell
curl.exe -i -X POST http://127.0.0.1:8082/api/accounts -H "Content-Type: application/json" -H "X-Chronix-Environment: prod" --data '{"name":"TECHR39-mismatch"}'
Invoke-RestMethod http://127.0.0.1:8082/api/accounts
~~~

For the wrong-database startup check, stop DEV and open a fresh backend/
PowerShell terminal. Use only the TEST credentials, never PROD:

~~~powershell
$env:SPRING_DATASOURCE_URL = 'jdbc:postgresql://localhost:5432/chronix_test'
$env:SPRING_DATASOURCE_USERNAME = 'chronix_test_app'
$env:SPRING_DATASOURCE_PASSWORD = [IO.File]::ReadAllText((Join-Path (Get-Location) '.env.local/CHRONIX_TEST_PASSWORD'))
try { .\mvnw.cmd "-Dspring-boot.run.profiles=dev" spring-boot:run } finally {
  Remove-Item Env:SPRING_DATASOURCE_URL,Env:SPRING_DATASOURCE_USERNAME,Env:SPRING_DATASOURCE_PASSWORD
}
~~~

Expected: Database identity mismatch for Chronix dev; migration refused.
If the test connection itself fails, repair test credentials first and repeat.
Restart DEV normally afterwards.

## Implementation checks (2026-12-19)

- Maven 20 database-independent API/environment checks: PASS (offline with
  Aether named lock factory set to noop for the restricted agent).
- Frontend lint/build and 6 report tests: PASS.
- Browser contract suite blocked by missing Playwright module.
- PostgreSQL read-only connection timed out on IPv4 and IPv6. Actual DEV
  provisioning, database-backed Maven suite, live E2E, PROD backup/cleanup
  and owner acceptance are pending. No database writes were performed.

## Owner verification follow-up (2026-12-19)

The table below records the original TECHR-39 URLs. For the current named
addresses, see [TECHR-42](TECHR_42_LOCAL_URLS.md).

| Environment | Frontend | Backend | Database identity |
| --- | --- | --- | --- |
| DEV | [http://localhost:5173](http://localhost:5173) | [http://127.0.0.1:8082](http://127.0.0.1:8082) | chronix_dev / chronix_dev_app |
| PROD | [http://localhost:4173](http://localhost:4173) | [http://127.0.0.1:8080](http://127.0.0.1:8080) | chronix / chronix_app |

- Owner confirmed DEV provisioning and actual actuator identity. DEV UI worked
  after clearing the stale configuration. Owner reported Maven BUILD SUCCESS.
- Owner confirmed PROD startup and reported preview working after the agent
  rebuilt the bundle without the stale E2E API override (8081).
- Owner confirmed HTTP 409 for GET /api/accounts on DEV with the PROD header.
  The automated environment test also passed for a mismatched POST.
- Owner reported completion of the one-time approved PROD reset. Exact
  post-reset table counts were not supplied. No agent database writes.
- Still unverified: live wrong-database startup, live E2E on 8081/5174,
  explicit DEV ACTIVE retention after Maven, and browser contract suite
  (Playwright unavailable in the agent environment).
