# TECHR-45: Phase 6.3 - Nginx reverse proxy and environment routing

## Architecture

Native Vite, Spring and the TECHR-42 Node proxy remain supported. Compose
builds now use the browser's own origin for /api; the standalone image build
continues to use the native direct API default unless CHRONIX_API_ROUTING is
set to same-origin. The frontend Nginx serves the built React assets and
proxies /api to backend:8082 (DEV) or backend:8080 (PROD). All other API
requests keep their method, path, query, body and environment header.
No Java, database schema, volume or business-rule changes are required.

The optional fourth container, a separately managed Nginx gateway, listens
on 127.0.0.1:80. It can start before either stack and uses Docker DNS
(127.0.0.11) to resolve the correct service alias at request time.

| Browser URL | Gateway alias | Internal API | Persistent project |
| --- | --- | --- | --- |
| http://chronix-dev | chronix-dev-ui:8080 | backend:8082 | chronix-dev |
| http://chronix | chronix-prod-ui:8080 | backend:8080 | chronix-prod |
| http://localhost:5173 | bypass gateway | backend:8082 | chronix-dev |
| http://localhost:4173 | bypass gateway | backend:8080 | chronix-prod |

The gateway joins two distinct external ingress networks; only the respective
frontend joins each network. Backends and PostgreSQL do not join ingress.
The existing direct backend loopback ports (8082/8080) remain available for
diagnostics, but Swagger and Actuator are not routed via the frontend.
Unknown gateway hosts return 404; unavailable upstreams return 502 without
fallback or automatic write retries. Frontend requests are capped at 10 MiB
at each Nginx layer. This is a local HTTP deployment, not public HTTPS or
authentication. Do not expose the ports or attach unrelated containers.

## Prerequisites

Use Docker Desktop Linux engine and Compose v2.24.4+, the existing
[Compose setup](TECHR_44_DOCKER_COMPOSE.md) and private env files.
Run all commands in the chronix repository root using PowerShell.
Windows hosts must map chronix-dev and chronix to 127.0.0.1
(see [TECHR-42](TECHR_42_LOCAL_URLS.md)). No new hosts edits are needed
if the short URLs already work. Stop the Node proxy before starting
Nginx; both bind port 80. Stop native apps only if they occupy the
corresponding Compose ports. Native PostgreSQL can remain running.

~~~powershell
docker version
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\local-proxy.ps1 -Action Stop
Remove-Item Env:CHRONIX_DEV_INGRESS_NETWORK -ErrorAction SilentlyContinue
Remove-Item Env:CHRONIX_PROD_INGRESS_NETWORK -ErrorAction SilentlyContinue
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\setup-ingress-networks.ps1
docker compose -f compose.gateway.yaml up -d --wait
docker compose -f compose.gateway.yaml ps
~~~

Network creation is idempotent; it refuses unexpected preexisting networks
with the same names. Keep these networks and credentials. No foreground proxy
terminal is required; Docker Desktop must remain running.

## DEV lifecycle

If .env.compose.dev already exists, reuse it and the existing DEV project.
If it is missing, use the TECHR-44 password setup (only for a new volume).
Do not set ingress network overrides in persistent env files.

~~~powershell
docker compose -p chronix-dev --env-file .env.compose.dev -f compose.yaml -f compose.dev.ingress.yaml up --build -d --wait
docker compose -p chronix-dev --env-file .env.compose.dev -f compose.yaml -f compose.dev.ingress.yaml ps
(Invoke-RestMethod http://127.0.0.1:8082/actuator/info).chronix
Invoke-RestMethod http://chronix-dev/api/accounts -Headers @{'X-Chronix-Environment'='dev'}
~~~

Expect three healthy stack containers plus the separately healthy gateway,
DEV identity dev / chronix_dev / chronix_dev_app, and the existing DEV
account directory at http://chronix-dev and http://localhost:5173.
Use the browser Network tab to inspect /api/accounts; it is now same-origin.
No automatic data migration or reset occurs. Rebuild after source changes.

~~~powershell
docker compose -p chronix-dev --env-file .env.compose.dev -f compose.yaml -f compose.dev.ingress.yaml down
docker compose -p chronix-dev --env-file .env.compose.dev -f compose.yaml -f compose.dev.ingress.yaml up -d --wait
~~~

Normal down preserves the DEV volume and external ingress network. Never
append --volumes. The gateway can stay up independently.

## PROD lifecycle (approved main only)

Use a distinct .env.compose.prod file and the matching PROD override.
Never add the DEV ingress override to a PROD stack or vice versa.

~~~powershell
docker compose -p chronix-prod --env-file .env.compose.prod -f compose.yaml -f compose.prod.yaml -f compose.prod.ingress.yaml up --build -d --wait
docker compose -p chronix-prod --env-file .env.compose.prod -f compose.yaml -f compose.prod.yaml -f compose.prod.ingress.yaml ps
(Invoke-RestMethod http://127.0.0.1:8080/actuator/info).chronix
~~~

Expect prod / chronix / chronix_app, http://chronix or
http://localhost:4173, no DEV tab label. Do not register test accounts in
the real PROD database. For an isolated PROD-shaped test, use the script below.

~~~powershell
docker compose -p chronix-prod --env-file .env.compose.prod -f compose.yaml -f compose.prod.yaml -f compose.prod.ingress.yaml down
docker compose -f compose.gateway.yaml down
~~~

Stopping the gateway alone leaves both stacks and data intact. For native
short URLs again, stop the gateway first, stop the matching Compose stack
to free its ports, then start the native apps and TECHR-42 Node proxy.
Without either gateway or Node proxy, the direct URLs work as before.

## Isolated acceptance checks

Close the native frontend/backend, Node proxy, named DEV/PROD Compose stacks
and persistent gateway if running (normal down or stop, never --volumes).
The smoke check refuses occupied ports rather than shutting existing apps
down itself. It uses random project names, random networks, separate
temporary passwords and fresh volumes; no native or persistent DB access.
The script uses curl.exe with explicit host resolution for automated HTTP
checks, so the Windows hosts entries are only needed for the interactive browser step.

~~~powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\test-gateway.ps1 -Interactive
~~~

| ID | Action | Expected | Owner Pass/Fail |
| --- | --- | --- | --- |
| 01 | Run script; observe gateway start before stacks and unknown host check | Healthy gateway, unknown hostname 404, absent DEV and PROD 502 | |
| 02 | Observe stack topology, health, assets and API checks | Each stack has only its own ingress alias; separate DB identity; direct and named URLs serve HTML/JS and only matching API, Actuator via frontend 404 | |
| 03 | Observe POST and wrong-header checks | Correct environment creates unique TECHR45 profile, mismatched header returns 409, unrelated stack retains own profile | |
| 04 | Observe outage/recreation checks | Stopped DEV backend/frontend returns 502, PROD-shaped API remains available; DEV returns same account after recreation | |
| 05 | At interactive pause, open both short URLs and direct URLs in private windows; select respective profile and inspect Network /api/accounts | Distinct test profiles, DEV tab label only in DEV, API request uses current frontend origin | |
| 06 | Press Enter after browser review | Only disposable projects, volumes, networks and generated env files removed; script ends with TECHR-45 gateway smoke checks passed. | |
| 07 | Start normal DEV using above commands and view existing profiles, restart DEV with normal down/up | Existing DEV data preserved, both direct and named URLs work; no native data changes | |
| 08 | Stop gateway only, test direct DEV; optionally return to native | Direct URL still works, short URL unavailable until gateway or native proxy is restarted | |

Do not use real PROD data for tests. During the interactive pause only the
random disposable stacks are running. Press Enter removes them, so URLs stop
working until you start your normal stacks. No volume pruning is needed.
If cleanup fails, follow the exact project/network warnings and retain
the temporary env file; do not remove unrelated networks or volumes.

## Troubleshooting

- Port 80 occupied: stop the Node proxy or previous gateway, not arbitrary
  processes. Check docker compose -f compose.gateway.yaml ps.
- 502 frontend unavailable: start the selected Compose stack with its matching
  ingress override. Check frontend logs and gateway logs; allow several seconds
  for Docker DNS refresh after recreation.
- 502 API unavailable: check backend health at its direct diagnostic URL.
  Refresh before retrying mutations; requests are not automatically replayed.
- 409 environment mismatch: verify the hostname, frontend build mode, runtime
  port, and actual database identity. Do not reset or regenerate credentials.
- Browser profile selection is not authentication. Keep all listeners on loopback.

## Implementation checks (2026-12-20)

- Compose v5.8.1 configuration validation passed for DEV/PROD with ingress
  overrides and for the gateway (dummy process-local credentials; no DB access).
  Verified distinct aliases, networks, backend ports, same-origin build mode
  and unchanged volume sources.
- Native proxy unit tests (2) and API routing tests (3) passed. Frontend lint
  and build passed. PowerShell syntax checked.
- Docker Engine is not running in the agent terminal; actual container build,
  Nginx syntax/runtime, live smoke, browser and owner acceptance remain pending.
  No real environment was started or modified by the agent.
