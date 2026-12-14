# Chronix frontend

Chronix tracks study time for one local user across multiple profiles. The Phase 4 client uses React, TypeScript and Vite. The browser holds the working records. No running API or database is required for these flows.

## Run locally

From the repository's `frontend/` directory, use Node.js 22.21 (the version used for these checks) and npm in PowerShell.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the URL printed by Vite, normally [localhost:5173](http://localhost:5173/). Use the same origin each time to see the same records. For a disposable walkthrough, open [the Archive demo](http://localhost:5173/?demo=archive) in a fresh private browser session. Complete the 8 h Archive, create a week, add 2 h and close it. The balance should be 0 h and the profile should remain ACTIVE.

## Feature guide

| Start here | Question |
| --- | --- |
| [Profile](docs/PROFILE.md) | Who can create, edit or view records? |
| [Archive](docs/ARCHIVE.md) | How do dates, tickets and completion work? |
| [Challenge](docs/CHALLENGE.md) | What changes when a week closes? |
| [Storage](docs/STORAGE.md) | How are balances and past weeks recalculated? |
| [Statistics](docs/STATISTICS.md) | Which records count toward each metric and rank? |
| [Local storage](docs/LOCAL_STORAGE.md) | Where are records saved and how are demos isolated? |
| [Testing](docs/TESTING.md) | Which checks can be repeated before a release? |

## Reading the code

Start with [App.tsx](src/App.tsx) for raw records, session selection and writes. [Workspace](src/pages/Workspace/Workspace.tsx) chooses the screen. [Study types](src/types/study.ts) define dates, tickets and units. [Reports](src/utils/reports.ts) derives display values from raw records. Keep derived totals out of saved records.

## Phase 5 handoff

Preserve the examples in these guides as API acceptance cases. Enforce state transitions on the server, including concurrent requests. Use exact decimal hours and display timestamps in Asia/Ho_Chi_Minh. The existing period summary cannot recover individual historical edits. Decide how to handle existing browser data before switching persistence. See [repository guidance](../AGENTS.md) for the phase completion checklist.
