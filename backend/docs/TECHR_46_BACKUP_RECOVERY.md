# TECHR-46: Phase 6.4 - Deployment verification, backup and recovery

## Scope and safety

This is a local PostgreSQL 18 logical backup and recovery workflow for
the Docker Compose stacks, not native PostgreSQL or browser preview data.
The existing named DEV/PROD volumes remain unchanged. A named volume is
persistence, not an independent backup. A logical dump contains the schema,
rows, Flyway history and sequence values at a consistent snapshot; it does
not contain server roles, passwords or the entire Docker configuration.

Restore is deliberately **side-by-side only**: it starts PostgreSQL in a new
random project with its own volume, network and generated credentials. It
never restores into the named DEV/PROD stack. No application ports are
published during restore. Promoting a recovered database to replace real
data requires a separate owner-approved migration/cutover plan. Do not use
this script to import an untrusted dump; SQL in a dump is executable.
Only PostgreSQL 18 backups created by this workflow are supported.

## 1. Create a backup

Start Docker Desktop with Linux containers and the normal chosen stack
(see [Compose](TECHR_44_DOCKER_COMPOSE.md) and
[gateway](TECHR_45_NGINX_GATEWAY.md)). Run from the chronix repo root:

~~~powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\backup-db.ps1 -Environment dev
# For an intentional backup of the running approved PROD stack:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\backup-db.ps1 -Environment prod
~~~

The script selects exactly chronix-dev or chronix-prod, checks the Compose
service, expected volume, health, actual database, role, major version and
migration history. It uses pg_dump custom format and docker cp to transfer
binary bytes without PowerShell text redirection. No application rows are
written. Concurrent transactions may complete after the backup snapshot.

A successful folder is printed under Git-ignored .backups/:
chronix-dev-<UTC timestamp>-<random suffix>/ (or chronix-prod-...).
It contains database.dump and manifest.json. The manifest records
environment, DB, role, creation UTC, major version, bytes and SHA-256.
A failed copy is marked .partial and must not be used. The digest detects
accidental damage, not malicious replacement or authenticity. The backup
is not encrypted by this script. Copy the complete folder to a private,
protected independent disk before destructive maintenance, and keep the
original Compose credentials separately protected. Do not commit, share,
or store these files in public cloud folders. Backups may include personal
history even after an account is permanently deleted from the live DB.
Retention/deletion, automated scheduling and off-site storage are not
configured by this ticket; decide and apply retention as the owner.

## 2. Recover into a fresh isolated volume

Choose a complete trusted bundle printed in Step 1. DEV and PROD-shaped
bundles cannot be interchanged. Use the literal path to the folder:

~~~powershell
$backup = Read-Host 'Paste the complete backup folder path'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\restore-db.ps1 -Environment dev -BackupDirectory $backup
~~~

For a PROD backup use -Environment prod instead. The original stack may
remain running. The script validates metadata, length and SHA-256 before
contacting Docker, refuses process-level password overrides, creates a
random chronix46-recovery-<GUID> project and .env.compose.<project>, starts
only PostgreSQL, verifies the expected isolated volume and empty database,
and restores as the new application's role using one transaction and
exit-on-error. It checks Flyway history and prints the project name and
credential file. Original credentials/volumes are untouched. If restoration
fails, the new isolated project is retained for diagnosis; don't start its
backend. Repeat using a new project after resolving the error.

To inspect the recovered DEV account count without exposing the data:

~~~powershell
$project = Read-Host 'Paste the exact recovery project printed by the script'
if ($project -notmatch '^chronix46-recovery-[a-f0-9]{32}$') { throw 'Not a recovery project' }
docker compose -p $project --env-file ".env.compose.$project" -f compose.yaml exec -T postgres psql -X -U chronix_dev_app -d chronix_dev -c "SELECT status, count(*) FROM accounts GROUP BY status"
~~~

For PROD-shaped recovery, add -f compose.prod.yaml before exec and use
chronix_app / chronix. To stop the recovered database, use the same Compose
prefix with down instead of exec (no --volumes). This preserves the
recovered copy. Only if deliberately discarding this exact recovery copy
after verification, and after confirming its printed project name, use
down --volumes for that recovery project and remove its private env file.
Never use down --volumes for chronix-dev or chronix-prod. Do not attach
the recovery project to the gateway or run its application alongside a
named stack on the same ports.

## 3. Deployment recovery acceptance

Use only synthetic data. Close native apps or named stacks occupying
5173/8082/4173/8080 with normal stop/down; never remove their volumes.
Docker Desktop must be running. From repo root:

~~~powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-backup-validation.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-recovery.ps1 -Interactive
~~~

The offline test works without Docker. The smoke test uses randomly named
source and recovery projects for DEV and PROD-shaped copies, separate
credentials and volumes. It creates an account, Archive ticket (12.50 h),
Challenge ticket (2.25 h), closes one week (10 h), and compares all seven
application/migration tables before/after recovery. It updates the source
after backup to demonstrate point-in-time recovery without touching the
source. It checks the restored Storage (4.75 h), next generated identity,
app startup, same-origin API and both original project identities. During
each interactive pause, the direct URL serves the disposable recovery
copy. Press Enter to continue to the next check. Do not use short URLs for
these copies; the persistent gateway is not attached. Synthetic backup
files remain under .backups/smoke-<GUID> for inspection; only random test
volumes and their env files are removed automatically. Existing backups
and named DEV/PROD resources are never removed.

| ID | Action | Expected | Owner Pass/Fail |
| --- | --- | --- | --- |
| 01 | Run offline validation | PASS valid bundle and rejected mode, role, version, corrupted/truncated data, unrelated project and in-place restore | |
| 02 | Run smoke test | Each environment creates a bundle and rejects wrong environment/corruption without restoring | |
| 03 | Observe each recovery | All table records match snapshot, Flyway health UP, Storage preserved, new identity works | |
| 04 | At DEV pause open http://localhost:5173; at PROD pause open http://localhost:4173 in private windows; select TECHR46-dev/prod | Archive 12.50 h, closed week 2.25 h, balance 4.75 h, DEV label only on DEV | |
| 05 | Press Enter after each pause | Original disposable source retains post-backup changes; final TECHR-46 backup and recovery smoke checks passed | |
| 06 | Optionally start normal DEV; create backup via Step 1, recover via Step 2, inspect count, stop recovery with normal down | Original DEV remains available and unchanged; new recovery project is independent | |
| 07 | Run earlier gateway regression (after stopping named stacks and gateway normally) | TECHR-45 gateway smoke checks passed | |

Gateway regression command:
~~~powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-gateway.ps1
~~~

If any test fails, do not retry on real PROD; record the error and exact
random project. Retry cleanup only for the test project identified by the
script. After the smoke test, start your normal stacks again to use the
regular URLs. No native database connection is needed.

## 4. Daily Compose lifecycle

Use Docker Desktop with Linux containers, existing `.env.compose.dev` (and
`.env.compose.prod` only after approved `main` release), and the one-time
Windows hosts setup in [TECHR-42](TECHR_42_LOCAL_URLS.md). If an env file
is missing, recover the original credentials for an existing volume. Only
for a new stack use the [first-time password setup](TECHR_44_DOCKER_COMPOSE.md).
No credential generation, Windows startup registration or database migration
from a native installation is performed by the daily scripts.

From the repository root, run the desired command:

~~~powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-dev.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\stop-dev.ps1
# Approved main release only for PROD startup:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-prod.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\stop-prod.ps1
~~~

Start uses the fixed Compose project, creates/validates the ingress networks,
waits for the stack, checks the actual backend identity, stops only the managed
legacy Node proxy, starts the shared gateway and verifies its route. Use
http://chronix-dev/ (direct http://localhost:5173/) or http://chronix/ (direct
http://localhost:4173/). If port 80 is occupied by an unrelated process, resolve
it manually. If Docker reports a missing credential file, do not generate a
replacement for an existing volume. `-Build` is optional on both start scripts
after source changes; PROD `-Build` automatically performs the pre-build backup
described below. Direct start scripts without `-Build` do not pull or rebuild
existing images by default. Stop uses Compose `stop` only,
preserving volumes, containers and the shared gateway so another environment
can remain running. To stop only the shared gateway when both are stopped:

~~~powershell
docker compose -f compose.gateway.yaml stop
~~~

| ID | Manual check | Expected | Owner Pass/Fail |
| --- | --- | --- | --- |
| L01 | Run `test-lifecycle.ps1` with the same PowerShell command pattern | Offline PASS, no Docker calls | |
| L02 | On TECHR-46, run start-prod.ps1 | Refuses non-main branch before Docker access | |
| L03 | Start Docker Desktop, run start-dev.ps1, then open DEV short and direct URLs | DEV loads; `actuator/info` reports dev / chronix_dev / chronix_dev_app | |
| L04 | Note an existing disposable DEV account, run stop-dev.ps1, then start-dev.ps1 again | Account remains; DEV is unavailable only while stopped; shared gateway is retained | |
| L05 | After approved main release and first-time PROD setup, run start-prod.ps1 and stop-prod.ps1, without creating test accounts in PROD | PROD loads while running, stops without volume removal or DEV interruption | |

Offline command-plan, safety guard, and ingress metadata checks passed.
Live daily lifecycle is pending separate owner verification; previous
recovery acceptance does not independently verify these new wrappers.

### One-click Windows desktop shortcuts

Run once from the repository root as the normal Windows user:

~~~powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\install-shortcuts.ps1
~~~

This creates `Chronix.lnk` (PROD start), `start-dev.lnk` (DEV start),
`stop-prod.lnk` (PROD stop), and `stop-dev.lnk` (DEV stop) in the current
user's actual Desktop folder. All use the existing Chronix frontend logo
rendered to `scripts/assets/chronix.ico`. The installer can be repeated for
the same checkout, including upgrading an existing two-shortcut setup. After
all new links are created, automatically remove the previous names
`Chronix-dev`, `Chronix-stop`, and `Chronix-dev-stop` only if their target and
arguments match the links installed by this checkout. Unrelated existing
shortcuts are not overwritten or removed. Delete only these four
shortcut files to uninstall; no app data is affected.

For Start, the launcher checks the release branch and credentials before it starts
Docker Desktop. It supports the per-user and system Docker Desktop installs,
requires the local Linux engine, waits for readiness, calls the daily start
wrapper and opens the default browser only after stack and gateway checks.
It uses the direct loopback URL if the short hostname is not mapped locally.
The console closes on success and remains available on failure. Simultaneous
shortcut launches are serialized (the second asks the user to retry).
Both Start shortcuts pass `-Build` to their matching wrappers on every launch,
so Compose builds images from the current local source and reuses cached layers
when possible. It also updates an already running stack when images change.
Existing database volumes are retained. The user must checkout and pull the
desired branch manually; existing shortcuts work without reinstallation.
PROD startup is allowed only when the same checkout is on approved `main`.
No automatic Git checkout/pull, credential creation or Windows login startup
is performed.
If the repository moves, remove/rename the old
shortcuts and run the installer from the new location.

### Automatic PROD pre-build backup

`Chronix` and direct `start-prod.ps1 -Build` require a successful backup
before Compose is allowed to build or recreate application containers.
For a new installation without the named PROD volume or any PROD containers,
there is no database to back up. Otherwise the script requires the expected
volume and exactly one existing PostgreSQL container mounted to that volume.
If stopped, it starts only that original database container and waits up to
180 seconds for health, without recreating it. The existing backup routine
checks the database, role, PostgreSQL major version, schema and archive;
the completed bundle is then checked for identity, size and SHA-256.
Any failed check, database health failure or backup failure aborts the upgrade.
If existing data has lost its original container, recover the stack manually;
do not remove the volume or regenerate credentials to bypass the guard.

Close PROD browser activity before upgrading so no new writes occur after the
backup snapshot. Backup is deliberately attempted even when the local source
has not changed; no automatic retention/deletion is performed. The private
`.backups/chronix-prod-*` bundles accumulate; monitor available disk space and
keep independent protected copies. A stopped database started for backup may
remain running if the upgrade fails; use `stop-prod` to stop it safely if needed.
A verified bundle is not an automatic restore or rollback; follow isolated
recovery instructions if an upgrade fails after the backup.

For Stop, the same launcher calls only the matching `stop-dev.ps1` or
`stop-prod.ps1` wrapper. It never starts Docker Desktop to stop a stack,
never opens or closes a browser tab, and never removes volumes or the shared
gateway. If Docker is unavailable or the configuration is missing, it reports
the error and retains the console. If a start or stop shortcut is already
running, wait for it to finish before clicking another shortcut.

| ID | Manual check | Expected | Owner Pass/Fail |
| --- | --- | --- | --- |
| S01 | Run `test-shortcuts.ps1` | Offline PASS; real temporary links, correct mode and icon, no Desktop changes | |
| S02 | Run installer and inspect Desktop | Chronix, start-dev, stop-prod, stop-dev with Chronix icon; managed old shortcut names removed safely | |
| S03 | With valid DEV credentials and Docker Desktop closed, double-click start-dev | Docker Desktop starts, DEV becomes ready, default browser opens DEV | |
| S04 | Double-click start-dev again without source changes | Compose builds using cached layers where possible, existing data remains visible, browser opens | |
| S05 | Double-click Chronix while on TECHR-46 | Clear release-branch error, no PROD startup or browser launch | |
| S06 | After approved main release and PROD credential setup, double-click Chronix | For existing PROD, a verified new backup appears before build; PROD becomes ready, browser opens PROD | |
| S07 | With DEV running and a disposable DEV profile visible, double-click stop-dev; refresh the DEV page, then double-click start-dev again | DEV is unavailable after stop, Docker Desktop and gateway remain running, original profile is visible after restart | |
| S08 | After approved PROD release, with both separate stacks running, double-click stop-prod | Only PROD stops; DEV remains available, no volume or browser tab is removed. Restart PROD to resume use. | |
| S09 | With valid DEV credentials, checkout/pull a branch containing a visible UI change and the updated launcher; double-click start-dev (also works while DEV is running) | Updated frontend is visible, matching DEV backend is started, and existing DEV data remains | |
| S10 | Run `test-prod-upgrade.ps1` | Offline PASS; backup precedes build, first startup works, missing/incorrect/failed database or backup blocks upgrade | |
| S11 | After approved main release, note existing PROD data, stop-prod, then double-click Chronix | Original DB starts, verified backup is created, new app loads and existing data remains; no test writes to PROD | |
| S12 | After next PR to main, pull on main, close PROD browser activity and double-click Chronix | A new verified PROD backup is created before build; new release is visible and DEV remains independent | |

The four renamed Windows shell links, managed old-name migration and unrelated link protection were verified in a temporary directory and
the PROD launcher rejected TECHR-46 before Docker access. Actual Desktop
installation and Docker/browser launch remain owner checks.

The follow-up automatic build change passed the offline launcher dispatch check
using temporary wrappers (`dev:True`, `prod:True`), Windows shortcut tests,
offline lifecycle tests and PROD upgrade orchestration tests with simulated
Docker and backups. Live source-change, pre-build backup and data-retention
checks remain pending (S04, S06, S07, S09, S11, S12).

## Checks performed (2026-12-20)

- PowerShell syntax checks and offline manifest validation passed.
- During owner smoke testing, Docker returned exit 64. Windows PowerShell
  argument forwarding was reproduced stripping quotes from the volume
  inspection template. Volume verification now parses JSON instead and
  offline checks accept only the expected named volume. The owner reported
  successful manual testing after the fix on 2026-12-20.
  Docker failures now include the subcommand and caller location; retain the
  preceding Docker error if a retry fails.
- Backup and recovery private paths confirmed Git-ignored.
- Docker CLI and Compose are installed; the agent terminal cannot access
  the Docker Engine (permission denied on Docker Desktop named pipe).
  The live smoke command was attempted and stopped at the engine guard (exit 1).
  The owner subsequently reported successful manual testing of the recovery
  workflow. Live results are owner-reported, not independently observed by
  the agent. No real stack or data was modified by the agent.
