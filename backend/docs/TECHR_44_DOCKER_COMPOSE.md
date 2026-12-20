# TECHR-44: Phase 6.2 - Docker Compose and persistent PostgreSQL

Phase 6.3 update: Compose frontend builds now route API requests same-origin through Nginx. For the optional container gateway, see [TECHR-45](TECHR_45_NGINX_GATEWAY.md). The following records the Phase 6.2 architecture and acceptance history; existing direct URLs and lifecycle commands remain supported.

This phase runs three containers with one command: PostgreSQL 18, the Spring
Boot backend and the built React frontend. Native PostgreSQL and the native
DEV/PROD/TEST startup commands remain unchanged. Docker data starts empty;
there is no automatic migration, deletion, or connection to native databases.
The frontend still calls the existing browser-facing loopback API. Shared
reverse proxy routing and backup/restore are later deployment phases.

## Environment layout

| Stack | Compose project | Frontend | Backend | DB / application role | Named volume |
| --- | --- | --- | --- | --- | --- |
| DEV (default) | chronix-dev | http://localhost:5173 or http://chronix-dev via local proxy | http://127.0.0.1:8082 | chronix_dev / chronix_dev_app | chronix-dev_postgres_dev_data |
| PROD (explicit override) | chronix-prod | http://localhost:4173 or http://chronix via local proxy | http://127.0.0.1:8080 | chronix / chronix_app | chronix-prod_postgres_prod_data |

The database port 5432 is not published to the host. The backend connects to
the PostgreSQL service by name over an internal database network. The frontend
joins only the web network; published frontend/API ports bind to loopback.
The normal short URL proxy from TECHR-42 remains optional and unchanged.
Do not expose Chronix on a public network: local profile selection is not
authentication.

The official PostgreSQL 18 image initializes its cluster under
/var/lib/postgresql (the named volume mount). On first boot the read-only
init script creates a non-admin login and transfers database ownership to it.
Flyway migrates using this application role after the existing startup guard
verifies the database and user. The DB health check actually logs in over TCP
with that role; backend health checks HTTP 200 from Actuator; frontend health
checks the static entry page. Compose waits for healthy dependencies.
An unhealthy container is not automatically restarted. No automatic
startup policy is installed in this phase.

## First-time setup (Windows PowerShell)

Use Docker Desktop running Linux containers, Compose v2.24.4 or newer
(for explicit override tags), and a local Docker context. Run all commands
from the repository root. Stop native frontend/backend processes that use
the same ports; native PostgreSQL can stay running.

~~~powershell
docker version
docker compose version
docker context show
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup-compose-passwords.ps1 -Environment dev
~~~

Run password setup only once per stack. It creates a Git-ignored
.env.compose.dev file with distinct random admin and app passwords and
refuses to replace an existing file. PROD has its own .env.compose.prod.
Keep the files private (including backups). Docker administrators can read
runtime environment variables; do not share Docker inspection/config output.
Never reuse native passwords or share the DEV and PROD secret files.
Do not export CHRONIX_COMPOSE_ADMIN_PASSWORD or CHRONIX_COMPOSE_APP_PASSWORD
in your terminal: process environment variables override the env-file.
If set, remove the process-local overrides before continuing:

~~~powershell
Remove-Item Env:CHRONIX_COMPOSE_ADMIN_PASSWORD -ErrorAction SilentlyContinue
Remove-Item Env:CHRONIX_COMPOSE_APP_PASSWORD -ErrorAction SilentlyContinue
~~~

The database init script runs only on an empty volume. Changing or
regenerating the env-file does not rotate existing DB passwords.
Preserve the original credentials and volume; do not delete the volume
to troubleshoot startup.

## DEV lifecycle

~~~powershell
docker compose -p chronix-dev --env-file .env.compose.dev config --quiet
docker compose -p chronix-dev --env-file .env.compose.dev up --build -d --wait
docker compose -p chronix-dev --env-file .env.compose.dev ps
Invoke-RestMethod http://127.0.0.1:8082/actuator/health
(Invoke-RestMethod http://127.0.0.1:8082/actuator/info).chronix
~~~

Expect three healthy containers, UP, and dev / chronix_dev / chronix_dev_app.
Open http://localhost:5173; the first boot has no profiles and the tab is
Chronix [DEV]. This is a built client, not hot-reloading Vite. Rebuild after
source changes. For troubleshooting, use:

~~~powershell
docker compose -p chronix-dev --env-file .env.compose.dev logs --tail 80 backend
docker compose -p chronix-dev --env-file .env.compose.dev logs --tail 80 postgres
~~~

Review/sanitize logs before sharing. To stop (containers retained), start
again, or remove containers without removing data:

~~~powershell
docker compose -p chronix-dev --env-file .env.compose.dev stop
docker compose -p chronix-dev --env-file .env.compose.dev up -d --wait
docker compose -p chronix-dev --env-file .env.compose.dev down
docker volume inspect chronix-dev_postgres_dev_data --format '{{.Name}}'
docker compose -p chronix-dev --env-file .env.compose.dev up -d --wait
~~~

The named volume retains data across down and recreation. Never use
down --volumes, docker volume rm/prune or system prune --volumes for a
persistent stack. A volume is not a backup. The test script is the only
procedure here that deletes its own randomly named disposable volumes.

## PROD lifecycle (after approved main)

The override replaces the DEV ports and volume instead of appending them.
Use it only from approved main, not for testing a ticket against real data.
The first Compose PROD database is independent even if the native PROD has
existing profiles. Moving native data requires a separate owner-approved
migration/backup plan. Set up PROD passwords once and keep them private.

~~~powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup-compose-passwords.ps1 -Environment prod
docker compose -p chronix-prod --env-file .env.compose.prod -f compose.yaml -f compose.prod.yaml config --quiet
docker compose -p chronix-prod --env-file .env.compose.prod -f compose.yaml -f compose.prod.yaml up --build -d --wait
docker compose -p chronix-prod --env-file .env.compose.prod -f compose.yaml -f compose.prod.yaml ps
(Invoke-RestMethod http://127.0.0.1:8080/actuator/info).chronix
~~~

Expect prod / chronix / chronix_app and http://localhost:4173 (no DEV label).
To stop and retain data:

~~~powershell
docker compose -p chronix-prod --env-file .env.compose.prod -f compose.yaml -f compose.prod.yaml down
~~~

DEV and PROD may run concurrently if native apps do not occupy their ports.
Never override project names, use the wrong env-file, or attach another
stack's volume. Docker's two independent databases are not replacements for
the native automated test database chronix_test; run Maven tests with the
existing isolated test setup.

## Isolated acceptance smoke (Windows)

Stop native frontend/backend or named Compose applications occupying 5173,
8082, 4173, 8080. Leave native PostgreSQL alone. Run from repository root:

~~~powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-compose.ps1 -Interactive
~~~

The script uses two random project names, separate generated secret files,
separate fresh volumes, and fixed local application ports. It checks missing
credentials, final Compose topology, DB identity and privileges, Flyway
migrations V1 through V3, health, HTTP asset loading, environment header mismatch (409),
registration, persistence after down/up, and independent accounts in both
stacks. It never connects to a native DB. During the pause, use private
browser windows at localhost:5173 and localhost:4173: each shows a different
ACTIVE T44 profile. Reload and select it. Verify the DEV tab label and
absence of DEV label in the PROD-shaped stack. Press Enter to remove only
the random test projects and their volumes; the persistent named DEV/PROD
stacks are not removed. Without -Interactive, cleanup runs immediately.
If cleanup fails, use the exact random project and retained env-file named
in the warning to retry; never prune other resources.

| ID | Acceptance test | Expected | Owner Pass/Fail |
| --- | --- | --- | --- |
| 01 | Run Docker version, isolated smoke script | Missing passwords rejected; Compose config valid for each environment | |
| 02 | Observe topology/health/migration checks | Three healthy services; database internal, no published DB port, role non-admin; both migrations applied | |
| 03 | During interactive pause, open both browser URLs, select respective profiles | DEV and PROD-shaped frontend connect only to matching API; different persisted profiles, correct labels | |
| 04 | Observe persistence checks | Same account IDs and names survive down/up for both volumes | |
| 05 | Observe mismatched header and isolation checks | HTTP 409; each DB holds only its own test account | |
| 06 | Press Enter; run docker ps -a and docker volume ls | Random test containers and volumes removed; existing resources unchanged | |
| 07 | Start normal persistent DEV stack (optional), register a disposable profile only if fresh/empty, down/up | Volume remains, profile persists; no native DB changes | |
| 08 | Stop Compose DEV, then start native DEV normally | Existing native DEV remains accessible and independent | |

## Implementation checks (2026-12-20)

- PowerShell scripts parsed successfully. Password generator exercised in a
  temporary directory: four distinct passwords; existing file preserved on
  repeat invocation. Git ignores the credential file paths.
- Docker CLI is unavailable in the restricted agent terminal. Compose engine
  validation, real container builds, health checks, browser checks,
  persistence and cleanup need the owner smoke run. Git Bash syntax check
  was blocked by Windows sandbox access restrictions. No native database
  connection or data changes were made.
- No application Java/TypeScript business logic changed. Phase 6.1 isolated
  smoke run was reported passed by the owner before this ticket.

## Owner verification and post-smoke startup (2026-12-20)

- Owner reported `TECHR-44 Compose smoke checks passed.` The isolated stacks
  are intentionally removed before this message appears. A stopped frontend
  results in an unavailable direct URL and a 502 from the optional local proxy.
- To use DEV after the smoke run, follow the first-time setup and DEV lifecycle
  commands above (fixed project `chronix-dev`, not the random smoke project).
  Owner confirmed completing the password setup, startup, status and access
  steps. The agent did not independently execute Docker.
- Owner confirmed PASS for Step 5: DEV API identity and data persistence after
  down/up of the named DEV stack. No migration of native data is implied.
