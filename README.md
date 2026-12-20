# Chronix

A personal study tracker for logging study hours, tracking weekly challenges, and managing a balance of saved study hours (Storage). The normal frontend uses the Spring Boot REST API and stores records in PostgreSQL. Explicit demo URLs remain isolated in browser storage.

## Tech Stack

- `frontend/`: React, TypeScript, and Vite.
- `backend/`: Java 21, Spring Boot, and Maven Wrapper.
- Database: PostgreSQL.

## Local Setup

Follow the [backend setup](backend/README.md) for Java 21, PostgreSQL, Flyway and integration tests. Use Node.js 22.12 or later for the frontend.

Start the backend from the repository root:

```powershell
Set-Location backend
.\mvnw.cmd spring-boot:run
```

Wait for the health endpoint to report UP. In a separate PowerShell window, start the frontend from the repository root:

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Open the [frontend](http://chronix-dev) after the [one-time short URL setup](backend/docs/TECHR_42_LOCAL_URLS.md), or use http://localhost:5173 without the proxy. Check [backend health](http://127.0.0.1:8082/actuator/health). The DEV backend listens on http://127.0.0.1:8082; see [integration setup and verification](frontend/docs/API_INTEGRATION.md).

For Phase 5 release checks, use the [isolated integration verification guide](backend/docs/PHASE_5_4_TESTING.md).


## Environment separation and deployment

Use [TECHR-39 environment separation](backend/docs/TECHR_39_ENVIRONMENTS.md)
for DEV, PROD and automated TEST commands, separate databases and verification.
DEV is the default local development mode. PROD uses the existing chronix
database and the explicitly selected prod profile with a built frontend.

### Local access URLs

| Environment | Frontend | Backend |
| --- | --- | --- |
| DEV | [http://chronix-dev](http://chronix-dev) | [http://127.0.0.1:8082](http://127.0.0.1:8082) |
| PROD | [http://chronix](http://chronix) | [http://127.0.0.1:8080](http://127.0.0.1:8080) |
| TEST (E2E) | [http://localhost:5174](http://localhost:5174) | [http://127.0.0.1:8081](http://127.0.0.1:8081) |

The short frontend URLs are local-only addresses (TECHR-42).
For **native** short URLs, configure Windows hosts once and run `.\scripts\local-proxy.ps1 -Action Start` from the repository root. The proxy runs in the background; use `-Action Status` or `-Action Stop` to manage it. No automatic startup is installed.
Without the proxy, use http://chronix-dev.localhost:5173 or http://chronix.localhost:4173; the original localhost URLs also remain available. See [named URL verification](backend/docs/TECHR_42_LOCAL_URLS.md).

Clear obsolete VITE_API_BASE_URL overrides before starting Vite or building
the PROD frontend; the selected mode supplies the correct default API origin.

The Deployment phase will use Docker Compose for frontend, backend and PostgreSQL startup and persistent data management.

Phase 6.1 adds [standalone Docker images and isolated smoke checks](backend/docs/TECHR_43_DOCKER_IMAGES.md). Phase 6.2 adds [Docker Compose, isolated DEV/PROD stacks and persistent PostgreSQL](backend/docs/TECHR_44_DOCKER_COMPOSE.md). Phase 6.3 adds [Nginx same-origin API routing and a local hostname gateway](backend/docs/TECHR_45_NGINX_GATEWAY.md). Use the container gateway instead of the Node proxy with Compose (both bind port 80). Existing native commands and direct URLs remain supported.

Phase 6.4 adds [PostgreSQL backup, isolated recovery and deployment acceptance](backend/docs/TECHR_46_BACKUP_RECOVERY.md). Back up before upgrades; recovery never overwrites the named DEV/PROD volumes.

### Daily Compose startup (Windows)

Open Docker Desktop and wait for the Linux engine. From the repository root:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-dev.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\stop-dev.ps1
```

Isolated PROD startup requires the approved `main` release and its existing
`.env.compose.prod` credentials. Use `start-prod.ps1` / `stop-prod.ps1` with
the same command pattern. Add `-Build` to a start script after source changes;
PROD `-Build` automatically creates and verifies a backup of the existing
database before upgrading. See [daily startup, first-time setup and manual
checks](backend/docs/TECHR_46_BACKUP_RECOVERY.md#4-daily-compose-lifecycle).

For one-click startup and shutdown on Windows, install the four desktop shortcuts once:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-shortcuts.ps1
```

Double-click **start-dev** or **Chronix** to start Docker Desktop if needed,
start the matching stack, and open the default browser after verification.
Both Start shortcuts build from the current local checkout on every launch,
reusing Docker build cache where possible. Pull or checkout changes yourself;
the shortcuts do not change Git branches or pull code. Existing shortcuts do
not need to be reinstalled. **Chronix** requires an approved `main` release
and original PROD credentials. Before every PROD build with existing data,
it automatically backs up and validates the database bundle in `.backups/`.
If backup fails, the upgrade stops. Even unchanged PROD launches make a backup;
keep independent protected copies and manage disk space manually.
Double-click **stop-dev** or **stop-prod** to stop only the matching
stack while preserving all data and the shared gateway. Repeat the installer
to add Stop links and migrate the previously installed Chronix shortcut names.
