# Business API · TECHR-37

Open http://127.0.0.1:8082/swagger-ui.html after [setup](../README.md). Verify DEV identity at /actuator/info before making writes; never use PROD for these checks. Select Try it out, supply path IDs and JSON, then Execute. Use an isolated development database. Requests persist. Soft deletion retains names and history. Use a fresh name for each run. The rollback test below avoids manual database changes.

All paths below are relative to /api/accounts/{id} unless prefixed with /api. Use numeric IDs returned by the server. Profile selection is local and passwordless. Keep the server on loopback. The normal React client consumes these endpoints; explicit demos do not use the API.

`POST /api/accounts` rejects blank names or names longer than 15 Unicode code points after trimming and NFC normalization with HTTP 400. Exactly 15 characters is valid when the name is unique and no ACTIVE profile exists. For example, `1234567890123456` is rejected; `123456789012345` is valid. The database constraint independently prevents longer stored names.

| Step | Requests | Expected behavior |
| --- | --- | --- |
| 5 | POST /api/accounts with `{"name":"River37"}`, GET /api/accounts, GET /api/accounts/{id}, DELETE /api/accounts/{id} | Creation returns 201. Optional avatar defaults to "default". Delete only at the end of a separate run. Deleted accounts remain readable. |
| 6 | PUT /archive with `{"startDate":"2026-12-06","endDate":"2026-12-01"}`, GET /archive, POST /archive/complete | Both dates required. Add 8 hours before completion. Completing twice credits 8 once. |
| 7 | POST /dates with `{"studyDate":"2026-12-10"}`, POST /dates/{dateId}/tickets with `{"name":"SQL","hours":"8,00"}` | GET /dates lists nested tickets. Use PUT or DELETE on /dates/{dateId} or /dates/{dateId}/tickets/{ticketId}. Deleting a date removes its tickets. Duplicate dates conflict within a period. |
| 8 | POST /weeks with the same range, GET /weeks, PUT /weeks/{weekId} with a range | Complete Archive first. Only one week may be open. Append ?weekId={weekId} to POST and GET /dates for Challenge. Repeat Step 7 with 2 hours on the same calendar day. |
| 9 | GET /storage | Expect 10 hours with signed history newest first. Changes after completion append differences in the same transaction. |
| 10 | POST /weeks/{weekId}/close twice after confirmation | First returns charged=true and balance 0. Retry returns charged=false. Edit the closed ticket to 1.50. Balance becomes -0.50 and status remains ACTIVE. |
| 11 | GET /statistics and GET /api/ranking | Expect 9.50 learned, 1 active day, 2 tickets, 1 closed week, weekly average 1.50. Create and close another empty week to get -10.50 and DEAD. History remains readable. |

Invalid fields return 400, read-only writes 403, missing or unrelated records 404 and conflicting state or duplicate data 409. Send decimal hours as strings with a leading digit and up to two fractional digits. Totals per period cannot exceed 90071992547409.91.

TECHR-36 adds `DELETE /api/accounts/{id}/permanent`: returns 204 only for a DELETED profile, 403 for ACTIVE or DEAD, and 404 for a missing ID (including a repeated deletion). The existing DELETE endpoint remains soft deletion. See [requirements and verification](TECHR_36_PERMANENT_DELETION.md). Use only uniquely named disposable profiles when testing this irreversible operation.

Controllers bind requests. Services lock the profile before writes. JPA repositories persist the changes. Ledger requires an existing write transaction. Reports reads grouped ticket hours and ordered weeks from one repeatable-read snapshot. Weekly rows show ending balances newest first. Ranking includes every status, ordered by learning time, active days and then profile ID.

Run `.\mvnw.cmd "-Dtest=BackendApplicationTests#ledgerMatchesReportsAfterCorrectionsAndRepeatedClose" test` from backend for an isolated transactional workflow with rollback. It additionally removes the edited date before closing the empty week, so its final balance is -12.

TECHR-49 adds GET, PUT (multipart file), and DELETE /api/accounts/{id}/avatar.
This optional portal image is independent of accounts.avatar. All existing
profiles can read it; only ACTIVE profiles can upload, replace, or remove it.
See [portal avatar API and isolated tests](TECHR_49_PORTAL_AVATAR.md).
