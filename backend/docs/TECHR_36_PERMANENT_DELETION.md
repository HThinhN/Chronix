# TECHR-36: Permanent account deletion

Approved scope: only a DELETED profile can be permanently removed. The existing ACTIVE-to-DELETED action retains history and reserves the name. DEAD remains read-only. The new action removes the selected profile and its Archive, Challenge weeks, study dates, tickets and Storage transactions atomically. Its name becomes available under the existing registration constraints; a new registration has a new ID and no previous history.

The confirmation identifies the profile and warns that the deletion cannot be undone in the app. Cancel makes no write. On success, reload the directory and ranking, end the selection session, and return to Login or First Launch when empty. Other profiles remain unchanged. On a rejected request, retain the dialogue and show the error; if the outcome cannot be confirmed, require a fresh server read before retrying.

Scope: live application data only, not existing backups. The local application does not authenticate profile identities; the UI targets the selected profile and the API independently enforces its status. Do not expose the local API to an untrusted network.

## Verification

From `backend/`, run `./mvnw.cmd test`. Database tests use `chronix_test`, verify its identity, and include scoped deletion with Archive and Challenge data, name reuse, and rollback on a foreign-key failure at the last delete. From `frontend/`, run `npm.cmd run lint`, `npm.cmd run build`, `node --test tests/reports.test.mjs` and `node tests/api-integration.cjs` (Playwright and Chrome required).

For live checking, follow the isolated server setup in [Phase 5.4](PHASE_5_4_TESTING.md). Verify the actual database and role at http://127.0.0.1:8081/actuator/info before any writes. Set `VITE_API_BASE_URL=http://127.0.0.1:8081` in the frontend server terminal and `CHRONIX_TEST_RUN=1` in the test terminal. From `frontend/`, run `node tests/permanent-deletion-live.cjs`. It creates one uniquely named disposable profile, populates Archive and Challenge, checks rejection of an ACTIVE deletion, deletes through the UI, and re-registers the name with a new ID and empty history. The replacement is cleaned up by the script. If interrupted, inspect the printed disposable name and clean up ONLY that profile; never delete real data or reset tables.

### Manual acceptance

Use http://localhost:5173/ configured for port 8081 and http://127.0.0.1:8081/swagger-ui.html. Use a unique disposable name, e.g. `TECHR36-manual-20261219-01`, and do not proceed if a non-test ACTIVE account exists in the test database.

| ID | Action | Expected | Owner |
| --- | --- | --- | --- |
| 01 | Register and log in; open Profile. Call permanent DELETE on this disposable ACTIVE ID in Swagger. | Only soft Delete Account available; API returns 403. | |
| 02 | Create Archive (Dec 1–6), add Dec 1 and 8 h ticket, complete Archive; create week Dec 7–13, add Dec 7 and 2 h ticket, close week. Soft-delete the profile; log in again. | History retained, balance 0, DELETED, name reserved. | |
| 03 | Profile → Permanently Delete Account → Cancel. | Dialog closes; history and profile remain. | |
| 04 | Open confirmation again → Delete Permanently. | Login lists remaining accounts, target absent from ranking; GET old ID and repeated permanent DELETE return 404. | |
| 05 | Register same name (case/space variations also normalized) if no ACTIVE profile exists. | New ID, 0 tickets/hours, no previous Archive or weeks. | |
| 06 | Open Profile on a disposable DEAD account, if available; do not issue destructive requests to existing profiles. | No permanent deletion button. | |
| 07 | Restart the isolated backend; refresh frontend and GET old ID. | Target still absent; other accounts unchanged. | |
| 08 | Test last profile and rejected API in intercepted browser contract suite, not by clearing a real test database. | First Launch after last deletion; conflict leaves confirmation open. | |

Cleanup: on the replacement test profile only, soft-delete then permanently delete. No backup changes. Owner checks remain unmarked until performed.

### Execution status (2026-12-19)

- Frontend lint/build and 6 report tests passed.
- Backend compilation and 16 database-independent tests passed using offline Maven with its local-cache lock factory disabled for that invocation. The normal Maven invocation could not write its cache lock. All 14 PostgreSQL-backed cases were blocked during context startup because localhost:5432 refused the connection; no integration assertion was reached.
- Browser scripts passed syntax checks; browser execution was blocked by missing Playwright. Real browser/DB verification and owner acceptance remain pending.
