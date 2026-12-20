# TECHR-43: Phase 6.1 — application images

This ticket packages the Spring Boot backend and the React frontend independently.
It does not change business logic, native PostgreSQL, the local proxy, Windows hosts
or the existing DEV/PROD/TEST configuration. Docker Compose and persistent
PostgreSQL are planned for Phase 6.2; shared Nginx API routing for Phase 6.3.

## Image design

| Component | Build stage | Runtime stage | Container port |
| --- | --- | --- | --- |
| Backend | Eclipse Temurin JDK 21, Maven Wrapper | Eclipse Temurin JRE 21, executable JAR, UID/GID 10001 | DEV 8082 / PROD 8080 / E2E 8081 |
| Frontend | Node 22, npm ci, TypeScript and Vite | Unprivileged Nginx, static assets only | 8080 |

Both Dockerfiles use separate build and runtime stages. The backend skips test
execution during packaging because database-backed tests require a separate
test database; run regression tests separately. Docker ignores host dependencies,
local configuration and build artifacts. No actual database credentials are
passed as image build arguments. Provide the matching password at runtime.
The backend listens on all container interfaces, but publish only to host
loopback (127.0.0.1). The native Spring configuration remains loopback-only.
Do not expose Chronix on a public network: profile selection is not authentication.

The frontend defaults to a built DEV client (no Vite hot reload). Vite mode is
selected at build time, not altered by runtime environment variables. The
existing API origin and X-Chronix-Environment checks remain unchanged.

| Frontend build argument | Host port -> container port | Default browser API |
| --- | --- | --- |
| development (default) | 5173 -> 8080 | http://127.0.0.1:8082 |
| production | 4173 -> 8080 | http://127.0.0.1:8080 |
| e2e | 5174 -> 8080 | http://127.0.0.1:8081 |

## Build images

Prerequisites: Docker Desktop running Linux containers on Windows, or a Linux
Docker engine for the image commands; access to the image registry, Maven
Central and npm registry on a first build. The commands below start in the
repository root, not its parent workspace.

~~~powershell
docker version
docker build -t chronix-backend:techr43 ./backend
docker build -t chronix-frontend:techr43-dev ./frontend
docker build --build-arg CHRONIX_MODE=production -t chronix-frontend:techr43-prod ./frontend
docker build --build-arg CHRONIX_MODE=e2e -t chronix-frontend:techr43-e2e ./frontend
docker image ls chronix-backend
docker image ls chronix-frontend
~~~

For a standalone frontend demo, stop the native DEV frontend first:

~~~powershell
docker run --rm --name chronix43-demo -p 127.0.0.1:5173:8080 chronix-frontend:techr43-dev
~~~

Open http://localhost:5173/?demo=archive in a private browser window. Expect
Chronix [DEV], the clock favicon and demo data. Close the private window and
press Ctrl+C in the container terminal. A normal URL requires a matching live
backend. Do not launch a task-branch PROD image against real data.

## Isolated smoke test (Windows)

Stop native DEV frontend/backend if they occupy 5173 or 8082. Do not stop native
PostgreSQL, change secrets, or reset databases. From the repository root:

~~~powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-docker-images.ps1 -Interactive
~~~

The process-scoped execution-policy option does not change machine policy.
The script builds four images and starts PostgreSQL 18 in a randomly named
private Docker network without a published DB port or local data mount. It
creates a fresh chronix_dev database and non-admin chronix_dev_app role with
random disposable passwords, then starts the backend and built DEV frontend.
It verifies health, database identity, the empty account list, environment
header rejection, frontend HTML/JS, and a separate wrong-database startup
refusal. No native database is used. The wrong database check targets only
the temporary PostgreSQL container.

While the script pauses, open http://localhost:5173 in a private browser
window and http://127.0.0.1:8082/actuator/info. Verify the checklist below.
Only the disposable database is connected: optionally create TECHR43Smoke,
refresh, and verify the profile remains. Close the browser window and press
Enter in the script terminal to remove the test containers, their anonymous
volumes and their private network; smoke data is intentionally discarded.
Built images remain local. Do not use docker system prune or volume prune.
Without -Interactive, the script cleans up immediately after automated checks.

## Acceptance checklist

| ID | Action | Expected | Owner Pass/Fail |
| --- | --- | --- | --- |
| 01 | Run docker version and the image build commands (or smoke script) | Docker client/server available; all four images build | |
| 02 | Run the smoke script | Backend health UP; actuator reports dev / chronix_dev / chronix_dev_app; initially empty accounts | |
| 03 | During interactive pause, open http://localhost:5173 and check tab, logo and first launch | Chronix [DEV], correct clock icon, no existing profiles | |
| 04 | During pause, register TECHR43Smoke on the disposable database and refresh | Profile is ACTIVE and persists on reload; native data untouched | |
| 05 | Observe mismatch checks in script | Wrong request header returns 409; wrong DB startup fails before migrations | |
| 06 | End interactive pause and run docker ps -a | No containers from that smoke invocation remain; native services unaffected | |
| 07 | Run native frontend/backend as before (after smoke cleanup) | Existing DEV/PROD URLs and environment separation unchanged; check PROD read-only from approved main only | |

## Implementation checks (2026-12-20)

- Backend database-independent API tests: 22 passed, zero failures/errors,
  using Maven offline and the noop named-lock factory in the restricted agent.
- Backend executable JAR packaging: blocked offline by uncached Maven JAR
  plugin dependencies; online attempt blocked by access denied writing the
  host Maven repository metadata. Run the normal command
  `./mvnw.cmd -DskipTests package` from backend in the owner terminal.
- Frontend lint, all six report tests and local DEV/PROD/E2E builds passed.
  Built outputs were placed in temporary directories, not existing dist.
- Smoke script PowerShell syntax parsed successfully. Docker CLI was not
  available in the agent environment, so image builds, runtime checks,
  live browser acceptance and cleanup behavior remain unverified.
- Full database-backed Maven tests were not run in this ticket. No native
  database was accessed or modified.
