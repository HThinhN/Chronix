# TECHR-42: Named local frontend URLs

| Environment | Preferred frontend URL | Direct fallback | Backend API | Database |
| --- | --- | --- | --- | --- |
| DEV | http://chronix-dev/ | http://chronix-dev.localhost:5173/ | http://127.0.0.1:8082 | chronix_dev |
| PROD | http://chronix/ | http://chronix.localhost:4173/ | http://127.0.0.1:8080 | chronix |
| TEST (E2E) | http://localhost:5174/ | unchanged | http://127.0.0.1:8081 | chronix_test |

The optional local Node.js reverse proxy listens only on 127.0.0.1:80. It
routes the two short hostnames to the appropriate frontend, and /api requests
to the matching backend. DEV also forwards Vite's WebSocket for hot reload.
Unknown hosts return 404; unavailable upstreams return 502 without switching
environments. The proxy requires no new npm dependency. It is not a public
deployment or authentication layer. Docker Compose remains a separate phase.

Both direct fallback addresses and the original localhost port URLs still work
without the proxy. Direct URLs use their existing API origins; short URLs use
same-origin /api requests. Vite host checks, backend CORS allowlists, frontend
environment header checks and database identity guards remain isolated.
The browser's demo storage is scoped to the origin: use the original URL for
existing demo data. PostgreSQL records remain unchanged. Short HTTP hostnames
are not secure browser contexts, so locally generated UUIDs use Web Crypto
getRandomValues rather than randomUUID.

## One-time Windows setup (Administrator required)

1. Open Notepad as Administrator, then open
   C:\Windows\System32\drivers\etc\hosts (choose All files).
2. Preserve the existing content; add the following mappings if absent.
   If either name already points elsewhere, resolve the conflict first.

~~~text
127.0.0.1 chronix-dev
127.0.0.1 chronix
~~~

3. Save the file. In PowerShell run:

~~~powershell
ipconfig /flushdns
[System.Net.Dns]::GetHostAddresses('chronix-dev')
[System.Net.Dns]::GetHostAddresses('chronix')
~~~

Both names must resolve to 127.0.0.1. Do not add a public DNS record.
To undo, remove only those two added lines and flush DNS again.

## Start and verify

Follow [TECHR-39](TECHR_39_ENVIRONMENTS.md) for the existing PostgreSQL
credentials and setup. Stop only your existing Chronix terminals with Ctrl+C
before restarting the affected servers.

From the repository root, start the proxy in the background on Windows:

~~~powershell
.\scripts\local-proxy.ps1 -Action Start
~~~

The terminal can be closed after the script prints the running process ID.
Use the following commands from the repository root to check or stop it:

~~~powershell
.\scripts\local-proxy.ps1 -Action Status
.\scripts\local-proxy.ps1 -Action Stop
~~~

If PowerShell reports that script execution is disabled on your own machine,
use `Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned` in
the current terminal before retrying Start. This is session-scoped; do not
override organizational Group Policy or change the entire machine's policy.

Repeated Start does not start another managed proxy. State and logs are stored
in the Git-ignored .local-proxy/ directory. Stop checks the stored process ID,
process name and start time before ending the matching process; it does not
stop an unrelated service or a manually started foreground proxy. This does
not install a Windows service or configure startup at login; run Start again
after reboot if necessary. Frontend and backend servers still need to run.

Alternatively, run node scripts/local-proxy.mjs in the foreground for
debugging, and stop it with Ctrl+C before switching to the background mode.
If port 80 is already in use, identify the service (e.g. netstat -ano |
findstr ":80 ") and resolve the conflict yourself; do not stop an unrelated
service. Direct fallback URLs remain usable.

### DEV

From backend/:

~~~powershell
.\mvnw.cmd spring-boot:run
~~~

Check http://127.0.0.1:8082/actuator/info for dev / chronix_dev / chronix_dev_app.
From frontend/ in another terminal:

~~~powershell
Remove-Item Env:VITE_API_BASE_URL -ErrorAction SilentlyContinue
npm.cmd run dev
~~~

Open **http://chronix-dev/** (include http:// if the browser searches for
the name). Expect Chronix [DEV] and the same DEV records as the direct URL.

### PROD preview

Use a separate approved main checkout for real data; on this task branch
perform read-only checks only. Back up before upgrades.
From backend/:

~~~powershell
.\mvnw.cmd "-Dspring-boot.run.profiles=prod" spring-boot:run
~~~

Check http://127.0.0.1:8080/actuator/info for prod / chronix / chronix_app.
From frontend/ in another terminal:

~~~powershell
Remove-Item Env:VITE_API_BASE_URL -ErrorAction SilentlyContinue
npm.cmd run build
npm.cmd run preview
~~~

Open **http://chronix/** and compare with the direct PROD URL; do not mutate
PROD records. Both environments can run concurrently if their existing
ports are available. Use the Stop action when finished with the background
proxy (or Ctrl+C for the foreground command).

### Read-only negative checks

With the proxy and DEV backend running:

~~~powershell
curl.exe --noproxy "*" -i http://chronix-dev/api/accounts -H "X-Chronix-Environment: prod"
curl.exe --noproxy "*" -i http://127.0.0.1/ -H "Host: unknown"
~~~

Expect HTTP 409 from the first request and HTTP 404 from the second. Stop only
the DEV frontend in its terminal and reload http://chronix-dev/; expect a
502 instead of the PROD UI. Restart DEV to recover.

## Verification checklist

| ID | Owner check | Expected result | Pass/Fail |
| --- | --- | --- | --- |
| 01 | Hosts lookup; short DEV URL and direct fallback | Both names resolve locally; same DEV profile list and DEV title | |
| 02 | Short PROD URL and direct fallback (read-only) | Same PROD records, no mismatch | |
| 03 | Read-only negative checks above | 409 for wrong mode; 404 unknown hostname; 502 when unavailable | |
| 04 | DEV short URL /?demo=archive, add sample ticket and refresh; old demo URL | Ticket persists in short URL only; old demo unchanged | |
| 05 | DEV hot reload after saving a harmless local frontend edit | Vite HMR still operates (revert test edit) | |
| 06 | From repository root: node --test scripts/local-proxy.test.mjs | PASS; mock upstreams only | |
| 07 | From backend/: .\mvnw.cmd test | BUILD SUCCESS; isolated TEST database only | |
| 08 | Start background proxy, close the launch terminal, run Status in another terminal, then Start again | Proxy remains available; the same PID is reported | |
| 09 | Stop background proxy and run Status; then Start again | Only the managed proxy is stopped; direct frontend ports remain available; Start restores short URLs | |

No database or Windows hosts-file modifications are made by the proxy.
The owner must complete the Windows setup and live browser acceptance.

## Agent checks

- Local proxy tests (2/2): hostname and API routing, request body and headers,
  unknown host rejection, upstream failure isolation, DEV WebSocket forwarding
  and PROD upgrade rejection (mock upstreams).
- Frontend lint and production build: PASS.
- Backend EnvironmentApiTests (6/6): PASS, including short-origin isolation.
- Port 80 loopback bind and actual proxy 404 for unknown host: PASS.
- UUID smoke check: 1,000 distinct valid version-4 IDs.
- Windows background lifecycle: Start, Status, repeated Start (same PID),
  actual proxy 404, Stop and restart passed within the agent's command session.
  Port collision correctly failed without stopping the existing listener.
  The agent execution environment did not retain a child across command
  sessions; persistence after closing an owner's normal terminal is pending.
- Owner confirmed opening http://chronix-dev/ on 2026-12-19. Successful
  PROD access, live API identity and persistence after closing the terminal
  still require explicit confirmation.
- Actual browser resolution, live Vite HMR,
  live API access and the complete PostgreSQL test suite remain unverified.
