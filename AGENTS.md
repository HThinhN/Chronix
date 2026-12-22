# Chronix Development Guide

## Project and scope

- Chronix is a personal study tracker that runs locally. The MVP covers profiles, Archive, study Tickets, weekly Challenge activity, Storage, and basic reports.
- `backend/` contains Java 21, Spring Boot, Spring Data JPA, and the Maven Wrapper. The backend uses PostgreSQL, Flyway and Lombok. See backend/README.md for setup. The Phase 5.3 frontend normally loads and writes profiles through REST APIs. Explicit previews use separate browser storage; never migrate or overwrite legacy browser data without the owner's approval.
- `frontend/` contains React, TypeScript, and Vite. `README.md` explains local setup.
- Use proposal v0.5 and later owner-approved decisions as the requirements baseline. The Word proposal is in the parent workspace and may be unavailable in a standalone clone. The core rules below apply in either setup. Ask the owner about any missing decision that affects behavior.

## Working with the project owner

- Reply in Vietnamese by default, even when the request is in English. Keep explanations short and use a simple example when a rule is hard to understand.
- In step-by-step replies, briefly explain what each step does or why it is needed. For example, explain that adding Flyway lets the backend create and update the database schema using versioned SQL scripts.
- Write code, identifiers, code comments, and repository documentation in English by default.
- Keep changes focused on the current task. Reuse existing code and conventions. If a requirement needs to change, raise it with the owner before implementing the new behavior.

## Manual testing for every ticket

- After implementing each ticket, include a Vietnamese manual test guide in the handoff response before recommending closure, even when all automated tests pass.
- Map numbered test cases to the ticket's acceptance criteria. Cover the main workflow, relevant error cases, boundary values and regressions.
- For each case, state the objective, prerequisites, starting URL or working directory, test data, exact steps or commands, and observable expected results. Include safe cleanup or rollback steps when data changes.
- Provide a checklist for the owner to mark Pass or Fail. Leave owner results blank until reported. List checks you actually ran, their results and any unverified cases separately.

## Reporting substantial tasks

For each substantial task, such as a feature, project phase, or major document revision, include the following in the final response, even if progress updates were already shared.

- **What changed** — Summarize the outcome, key changes, and relevant files or deliverables. Identify any assumptions, mock data, or unfinished work that affects the result.
- **How to verify** — Give short, numbered steps the owner can repeat. Include the starting URL, file, or working directory, any required setup, and the exact actions or commands. Pair each action with its expected result. Include a relevant error case when applicable.
- **Checks performed** — Run the checks available to you and report actual results separately from expected results. State what passed, failed, or remains unverified and why.

## Phase completion and documentation

- Before closing each phase, update the relevant documentation in the same branch as the work. Include the documentation changes in the phase review.
- Keep the frontend guide in `frontend/README.md` and the affected feature pages in `frontend/docs/` aligned with the shipped behavior. Update backend and root setup instructions when dependencies, commands, configuration or persistence change.
- Cover the overview, business rules, component structure, data flow, validation rules, edge cases and repeatable testing instructions for each affected feature. Distinguish implemented behavior from planned work.
- Check links, commands and expected results against the implementation. Report documentation changes, checks performed, failures and unverified scenarios in the phase handoff.

## Backend learning notes

- When the owner encounters a bug while following backend guidance, document it in the private Vietnamese notes under `../docs/backend/` as soon as the owner chooses a solution, even if no code changes. Include the triggering step, sanitized error, evidence, cause, options and trade-offs, the owner's decision and its scope, actual fix, verification and prevention. Mark pending checks and update the same note after verification. Never treat a past decision as authorization to repeat a destructive operation.

- Whenever Codex implements backend code, create or update beginner-friendly learning notes in `../docs/backend/` relative to this repository (`C:\Users\LENOVO\Desktop\Tech Radar\Chronix\docs\backend`). Cover new knowledge from features, bug fixes, configuration changes, and dependencies.
- Write the learning notes in Vietnamese Markdown (`.md`). Explain what each concept is, why it is needed, how Chronix uses it, and provide a simple example or short code excerpt when useful. Assume the owner is new to backend development.
- Do not assume prior backend knowledge. Explain foundational terms and prerequisites when they first appear, including HTTP, API, REST, request/response, database, SQL, primary keys, and the roles of Controller, Service, and Repository when relevant. Define jargon before using it and build explanations from basic concepts toward the implementation.
- Split substantial topics into short files, update related existing notes instead of duplicating them, and reference the actual code or configuration for future study. Complete the learning notes with each backend task and link to them in the final response.
- These private study notes are separate from the English documentation tracked in this repository. Keep them outside the Git repository and exclude real credentials and secrets. If the outer workspace is unavailable, tell the owner and identify what notes remain to be written.

## Git and pull requests

- Use `dev` as the base for new work. Follow the existing ticket branch naming when a ticket is available, for example `TECHR-17`.
- Open a pull request from the task branch into `dev`. Promote `dev` into `main` through a separate pull request.
- Never push directly to `main` or `dev`. Merge through a pull request after the required approvals and checks. Respect the rules GitHub shows for the target branch.
- Commit, push, open pull requests, or merge only when the owner authorizes the action. Keep unrelated changes out of the task.

## Product rules

- Only one profile can be `ACTIVE` at a time. Soft deletion changes it to `DELETED` and preserves history. Both `DEAD` and `DELETED` profiles can log in to view history only, except that `DELETED` can permanently delete the selected profile after confirmation. Permanent deletion removes all its live database history atomically and releases its name; normal registration constraints still apply. `ACTIVE` and `DEAD` cannot be permanently deleted. Existing backups are not modified. Login is local profile selection, not authentication.
- TECHR-41: New profile names have at most 15 NFC-normalized Unicode code points after trimming. Frontend, backend and database enforce the limit. The owner approved a one-time V3 migration removing only existing names above 15 characters (all statuses) and their dependent data in DEV/PROD; this exception does not change the normal permanent-delete API rules. Back up existing data before V3; the owner waived manual backup for the current disposable DEV data only. Preserve the automatic PROD backup guard and never repeat this authorization for unrelated cleanup.
- The user completes Archive manually. Archive hours count toward Storage only after completion. Later edits recalculate the Archive contribution without counting it twice.
- Each profile has one Challenge after Archive. The Challenge lasts until the profile becomes `DEAD`. The user creates and closes each week manually. A week is either open or closed.
- Dates are user-entered records. Keep the agreed flexibility, including end dates earlier than start dates and dates outside a related record's range. Calendar dates never close weeks or charge Storage.
- Storage equals eligible Archive hours plus Challenge hours minus 10 hours for each closed week. Ticket changes affect the balance immediately when eligible, including edits to closed weeks while the profile is `ACTIVE`.
- Closing a week charges 10 hours exactly once, including when a request is repeated. Close the week, record the charge, and update the profile in one database transaction. A result of zero stays `ACTIVE`. A negative result is kept and changes the profile to `DEAD` only when closing a week. An edit that makes Storage negative does not itself change the status.
- Keep hour calculations exact using `BigDecimal` in Java and `NUMERIC` in PostgreSQL. Display dates and times in the Vietnam time zone (`Asia/Ho_Chi_Minh`).

## Local commands and verification

| Directory | Run locally | Check changes |
| --- | --- | --- |
| `backend/` | `./mvnw.cmd spring-boot:run` | `./mvnw.cmd test` |
| `frontend/` | `npm.cmd ci` then `npm.cmd run dev` | `npm.cmd run lint` and `npm.cmd run build` |

- The commands are for Windows PowerShell. Use the PostgreSQL settings in `backend/README.md` for backend startup and tests that load the database.
- For database changes, use versioned migrations and preserve existing data. Check the affected user flow. For weekly charge changes, verify the zero balance, negative balance, and repeated close cases.
- Keep credentials in environment variables or the private Git-ignored backend/.env.local/ directory. Never commit real passwords, tokens, or local secret files. Report which checks ran and flag anything still unverified.

## Phase 5.4 release verification (TECHR-40)

- Use backend/docs/PHASE_5_4_TESTING.md for real integration and repeatable checks.
- Live tests must use the isolated server at 127.0.0.1:8081 and verify its actual
  database and user identity before writes. Never test mutations against personal
  data. Use unique disposable names; retain history, and never reset a database
  without explicit approval.
- Record pending checks separately from completed ones; do not close the phase
  while live database or owner acceptance verification is pending.


## TECHR-39 environments and Deployment phase

- DEV: dev/TECHR branches, default Spring dev, chronix_dev/chronix_dev_app,
  backend 8082, frontend http://chronix-dev. Use disposable data for manual development.
- PROD: approved main, explicit Spring prod, chronix/chronix_app, backend 8080,
  built frontend at http://chronix for local checks. Back up before upgrades. Never test
  destructive changes against PROD; never reset it without specific approval.
- Automated TEST: chronix_test/chronix_test_app, Spring test (Maven) or e2e
  (live), backend 8081 and frontend 5174 for live checks. No manual ACTIVE
  profiles in this database. Verify actual identity before any test mutations.
- See backend/docs/TECHR_39_ENVIRONMENTS.md for all startup and verification steps.
- TECHR-42: short frontend URLs use the optional loopback-only local proxy and Windows hosts setup; direct localhost URLs remain available. See backend/docs/TECHR_42_LOCAL_URLS.md. Do not migrate browser demo data without approval.
- Deployment phase owner decision: use Docker Compose to run the frontend,
  backend and PostgreSQL together. Do not implement Docker in TECHR-39.

## Phase 6.1 Docker images (TECHR-43)

- Use the independent backend and frontend Dockerfiles and their restricted
  build contexts. Preserve runtime-only credentials and explicit environment
  identity checks. Publish local container ports to 127.0.0.1 only.
- Follow backend/docs/TECHR_43_DOCKER_IMAGES.md for smoke tests. The disposable
  PostgreSQL container is independent of all native DEV/PROD/TEST databases.
  Do not use native or real data for container acceptance tests.
- Do not claim container verification without running Docker. Deployment
  Compose, persistence, and shared reverse proxy routing are later phases.

## Phase 6.2 Docker Compose (TECHR-44)

- Follow backend/docs/TECHR_44_DOCKER_COMPOSE.md. Default Compose is DEV;
  explicitly select compose.prod.yaml and the separate PROD credentials
  only on approved main. Use the documented fixed project names for normal
  stacks and random projects for smoke testing.
- PostgreSQL 18 uses a separate named volume for each stack at
  /var/lib/postgresql. Do not publish database ports, mount native database
  directories, or remove persistent volumes. Never migrate native data
  without explicit approval. Preserve Git-ignored .env.compose.* credentials.
- Use scripts/test-compose.ps1 for isolated DEV and PROD-shaped acceptance.
  Only its exact randomly named disposable projects may use down --volumes.
  Do not claim Docker verification until this script actually passes.

## Phase 6.3 Nginx gateway (TECHR-45)

- Follow backend/docs/TECHR_45_NGINX_GATEWAY.md. Compose uses same-origin API
  forwarding; native Vite and the standalone image direct build remain supported.
- The optional gateway binds 127.0.0.1:80 and replaces the native Node proxy
  only while using Compose. Use the matching ingress override per environment;
  only frontends join dedicated ingress networks. Never expose local profile
  selection publicly or route Swagger/Actuator through the frontend.
- Retain existing volumes and credentials. Use scripts/test-gateway.ps1 for
  disposable isolated acceptance testing; no writes to persistent or native DBs.
  Never remove persistent volumes or claim live verification without Docker.

## Phase 6.4 backup and recovery (TECHR-46)

- Follow backend/docs/TECHR_46_BACKUP_RECOVERY.md. Use scripts/backup-db.ps1 for the running named Compose stack before upgrades. Keep complete .backups bundles private and copy them to protected independent storage.
- Restore only via scripts/restore-db.ps1 into a new isolated recovery volume; never overwrite DEV/PROD or native data. A recovery cutover needs separate explicit owner approval. Do not restore untrusted dumps.
- Run scripts/test-backup-validation.ps1 and scripts/test-recovery.ps1 for offline and disposable live checks. Only the exact random smoke projects may be automatically removed with down --volumes. Pending owner/live verification must be reported, not assumed.
- For daily use, follow the documented start-dev/stop-dev and start-prod/stop-prod wrappers. PROD startup is restricted to approved main. Stops preserve both data and shared gateway; use test-lifecycle.ps1 for offline checks, and never regenerate existing credentials.
- Windows desktop shortcuts are optional, user-installed through scripts/install-shortcuts.ps1. The launcher must verify the local engine, environment and readiness before opening a local browser URL; never bypass the PROD branch guard or overwrite unrelated shortcuts.
- Both Start shortcuts build images from the current local checkout on each launch using Docker cache; they never pull or switch branches. PROD `-Build` requires main and a successful verified backup of the existing named database before Compose builds, except for first startup with no volume or containers. Never bypass backup errors; use test-prod-upgrade.ps1 for offline guards. Backups are retained privately; Stop shortcuts preserve volumes.

## TECHR-48 profile redesign (frontend scope)

- The account character itself is the avatar, not a separate pet. Avatar Portal and Profile Information use the approved two-panel layout; Learning details can collapse without hiding primary metrics.
- The Change Avatar dialog validates and previews PNG, JPEG, WebP and GIF files locally (originally 8 MiB; now 10 MiB, 1024 x 1024, 200 GIF frames). It must not persist or mutate profile data until the later API/database integration. DEAD and DELETED cannot change the avatar; existing deletion rules remain.
- Verify with the isolated /?demo=profile flow and the checklist in frontend/docs/PROFILE.md. Run frontend lint, build and avatar-validation tests; report any browser checks that remain unverified.

## TECHR-49 portal avatar persistence (backend scope)

- Keep accounts.avatar (Login/Header/Statistics) unchanged; V4 creates only
  the optional account_avatars row. Never run ticket tests or upgrades on PROD.
- GET /api/accounts/{id}/avatar returns original image bytes or 404. PUT accepts
  multipart file, DELETE removes the optional image idempotently. Only ACTIVE
  profiles can write; DEAD/DELETED can read. Permanent account deletion cascades.
- Validate actual image format and decode, 10 MiB, 1024 x 1024, at most 200
  frames. Preserve GIF bytes and use a separate endpoint to avoid loading image
  bytes in directory/ranking responses. See backend/docs/TECHR_49_PORTAL_AVATAR.md.
- TECHR-50 connects frontend persistence. Use only TEST for Maven tests and
  disposable DEV profiles for manual API checks; no production data access.


## TECHR-50 portal frontend integration

- API sessions fetch the separate portal image only on Profile entry. Use the
  shared environment-checked request path for GET binary, PUT multipart and
  DELETE. Treat only verified 404 as absence; errors must not masquerade as it.
- Preview is unsaved until Save Avatar confirms 204. Reload from the server after
  confirmed or uncertain writes; on an uncertain write clear the preview so the
  owner can inspect the actual result. Remove requires confirmation and removes
  only the portal image. ACTIVE can write; DEAD/DELETED can read. Keep demo
  preview-only, main avatar/history unchanged, and revoke temporary object URLs.
- Follow frontend/docs/PROFILE.md. Run lint, build, unit and isolated browser
  contract tests; use disposable DEV data for real acceptance and never PROD.
- TECHR-50 follow-up: maximum Portal image is 10 MiB (10485760 bytes) for all
  supported formats. V5 relaxes only the database size constraint; never edit V4.
  Multipart and both Nginx request limits allow 11 MiB for overhead. The 1024 x
  1024 and 200-frame limits remain unchanged.
