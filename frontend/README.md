# Chronix frontend

Chronix tracks study time for one local user across multiple profiles. The Phase 5.3 client uses React, TypeScript and Vite. The normal app uses REST APIs and PostgreSQL as its data source. Explicit demos remain available without a backend.

## Run locally

Start PostgreSQL and Spring Boot using [backend setup](../backend/README.md). From the repository's `frontend/` directory, use Node.js 22.21 (the version used for these checks) and npm in PowerShell. DEV uses API http://127.0.0.1:8082; built PROD uses 8080, E2E uses 8081. Remove stale VITE_API_BASE_URL overrides. See [environment separation](../backend/docs/TECHR_39_ENVIRONMENTS.md).

```powershell
npm.cmd ci
npm.cmd run dev
```

Open [chronix-dev](http://chronix-dev/) after following the one-time hosts and proxy setup in [TECHR-42](../backend/docs/TECHR_42_LOCAL_URLS.md) (the direct loopback URL printed by Vite also works). Normal records follow the configured API/database, not the browser origin. For a disposable walkthrough, open [the Archive demo](http://chronix-dev/?demo=archive) in a fresh private browser session. Complete the 8 h Archive, create a week, add 2 h and close it. The balance should be 0 h and the profile should remain ACTIVE. Built PROD uses [chronix](http://chronix/); see [TECHR-42](../backend/docs/TECHR_42_LOCAL_URLS.md).

## Feature guide

The browser tab uses the shared Chronix clock logo as its favicon in DEV and PROD; the environment-specific tab titles remain unchanged. If an old icon is cached, refresh the tab after rebuilding the PROD frontend.

| Start here | Question |
| --- | --- |
| [Profile](docs/PROFILE.md) | Who can create, edit or view records? |
| [Archive](docs/ARCHIVE.md) | How do dates, tickets and completion work? |
| [Challenge](docs/CHALLENGE.md) | What changes when a week closes? |
| [Storage](docs/STORAGE.md) | How are balances and past weeks recalculated? |
| [Statistics](docs/STATISTICS.md) | Which records count toward each metric and rank? |
| [REST integration](docs/API_INTEGRATION.md) | How does the real app read and write server data? |
| [Local storage](docs/LOCAL_STORAGE.md) | How are old browser records and demos isolated? |
| [Testing](docs/TESTING.md) | Which checks can be repeated before a release? |

## Reading the code

Start with [App.tsx](src/App.tsx) for mode selection, [ApiSession](src/ApiSession.tsx) for live data and [DemoSession](src/DemoSession.tsx) for preview records. [API client](src/api/client.ts) defines requests and [model](src/api/model.ts) maps responses to UI models. [Workspace](src/pages/Workspace/Workspace.tsx) chooses the screen. [Study types](src/types/study.ts) define dates, tickets and units. [Reports](src/utils/reports.ts) derives demo values; normal statistics and Storage come from server responses.

## Phase 5 handoff

Normal mode uses the existing server rules and reloads server data after successful writes. Legacy browser data is not migrated or erased. The transaction table displays actual ledger entries; previews retain only simulated period summaries. Real database end-to-end verification is required before release. See [repository guidance](../AGENTS.md) for the phase completion checklist.

## Phase 6.1 container image

The frontend Dockerfile builds the React client with Node 22 and serves static
assets using unprivileged Nginx. Choose development (default), production or
e2e with the CHRONIX_MODE build argument; this is not a live Vite development
server. See [TECHR-43 image build and smoke tests](../backend/docs/TECHR_43_DOCKER_IMAGES.md).
The existing API origins, short URL handling, and native commands are unchanged.

## Phase 6.2 Docker Compose

The built frontend runs with its matching backend and PostgreSQL in the
[TECHR-44 Compose stack](../backend/docs/TECHR_44_DOCKER_COMPOSE.md).
DEV still uses port 5173 and the API on 8082; PROD uses 4173 and 8080.
The optional short URLs remain available through the existing local proxy.
Rebuild the frontend image after changes; Compose does not provide Vite
hot reload. Native Vite and preview commands remain available.

## Phase 6.3 Nginx gateway

Compose builds use the current browser origin for API requests and route
/api internally through frontend Nginx. Use the optional gateway for
http://chronix-dev and http://chronix instead of the native Node proxy.
Direct localhost URLs and native Vite behavior remain supported. See
[TECHR-45 setup and checks](../backend/docs/TECHR_45_NGINX_GATEWAY.md).

## TECHR-48 profile redesign

See [Profile](docs/PROFILE.md#techr-48--profile-redesign-frontend-only) for the two-panel layout, avatar GIF preview and review checklist. In a fresh private window use /?demo=profile without backend access. Previewing a GIF does not persist it. In normal API sessions, TECHR-50 adds Save Avatar and Remove Avatar for the separate Portal image; the main avatar remains unchanged. See [saved Avatar Portal](docs/PROFILE.md#techr-50---saved-avatar-portal) for DEV acceptance and browser contract tests.
