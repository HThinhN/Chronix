# Chronix frontend

Chronix tracks study time for one local user across multiple profiles. The Phase 5.3 client uses React, TypeScript and Vite. The normal app uses REST APIs and PostgreSQL as its data source. Explicit demos remain available without a backend.

## Run locally

Start PostgreSQL and Spring Boot using [backend setup](../backend/README.md). From the repository's `frontend/` directory, use Node.js 22.21 (the version used for these checks) and npm in PowerShell. The default API origin is http://127.0.0.1:8080. To override it, copy `.env.example` to `.env.local` and set `VITE_API_BASE_URL` (origin without /api); restart Vite. The backend CORS configuration allows localhost/127.0.0.1 on port 5173.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the URL printed by Vite, normally [localhost:5173](http://localhost:5173/). Normal records follow the configured API/database, not the browser origin. For a disposable walkthrough, open [the Archive demo](http://localhost:5173/?demo=archive) in a fresh private browser session. Complete the 8 h Archive, create a week, add 2 h and close it. The balance should be 0 h and the profile should remain ACTIVE.

## Feature guide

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
