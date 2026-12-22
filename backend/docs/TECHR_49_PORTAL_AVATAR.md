# TECHR-49 - Portal avatar API and additive database migration

## Scope and data safety

V4 creates account_avatars (one optional row per account) without modifying
any existing account, original avatar, study record or Storage transaction.
The original accounts.avatar remains the Login/Header/Statistics image; no
automatic copy to the portal table is performed. Soft deletion and DEAD status
preserve the portal. Permanent deletion of a DELETED account also cascades
to its image. Existing backups are untouched.

Do not run this ticket on PROD. Use native TEST for the automated suite and
disposable DEV profiles for manual requests. Preserve the existing PROD
main-only startup and verified backup guard. In a later approved production
release the only V4 change is creating an empty table. No reset or data
migration is needed. Do not edit V1-V4. The TECHR-50 follow-up uses V5 to expand the image size constraint without changing any existing avatar bytes or account data.

## API contract

All paths are /api/accounts/{id}/avatar, independent of the existing
/api/accounts/{id} JSON. No Base64 image payload in list or ranking. The
client can use GET for a portal image and fall back to the original avatar
on absence; TECHR-50 handles loading and errors in Profile.

| Method | Request | Response |
| --- | --- | --- |
| GET | numeric profile id | 200 with original bytes, actual Content-Type, no-store, nosniff; 404 if account or image missing |
| PUT | multipart/form-data, part named file | 204 after create or replace; 400 for corrupt, mismatched, empty or unsupported image and dimension/frame violations; 413 for size; 403 if read-only; 404 for missing account |
| DELETE | no body | 204 even if already absent; 403 for DEAD/DELETED, 404 for missing account |

Content is decoded server-side through Java ImageIO (PNG, JPEG, GIF) and
the TwelveMonkeys WebP provider. Maximum file size 10,485,760 bytes, width
and height 1024 pixels, 200 frames. Multipart request limit is 11 MiB.
GIF original bytes and animation are preserved; no cropping or flattening.
The Content-Type is derived from the decoder, not the filename or client
header. The profile lock serializes writes with account status changes.
The repository uses parameterized SQL and BYTEA. Both Nginx request limits are 11m to accommodate multipart overhead.

## Automated verification

From backend on Windows, with PostgreSQL running and valid existing
CHRONIX_TEST_PASSWORD configuration:

    .\mvnw.cmd test

BackendApplicationTests verifies the actual database and user before writes,
requires no preexisting ACTIVE profile, and rolls back fixtures. Migration
preservation is tested in an independent schema created inside a rolled-back
transaction. AvatarApiTests covers endpoint behavior, invalid images, limits,
read-only rules, binary equality and WebP decoding. The first build needs
Maven Central access to fetch the new WebP dependency.

## Manual API acceptance (native DEV only)

Use a disposable DEV database/profile. If an ACTIVE profile contains data
you want to keep, do not delete it; defer the mutation checks until a disposable
DEV profile is available. Close any existing native DEV backend before starting.

1. In backend run .\mvnw.cmd spring-boot:run. Check
   http://127.0.0.1:8082/actuator/info: environment dev, database chronix_dev,
   user chronix_dev_app. Stop immediately if any value differs. Never use 8080.
   Open http://127.0.0.1:8082/swagger-ui.html.
2. GET /api/accounts. If there is no ACTIVE profile, POST /api/accounts with
   {"name":"Portal49Test","avatar":"default"} (use a unique name if needed).
   Record the returned id. GET /api/accounts/{id}/avatar must return 404.
3. PUT /api/accounts/{id}/avatar: Try it out, enter id, select a valid GIF
   from disk under 10 MiB and 1024 x 1024 and <=200 frames. Execute: 204.
   GET the same path: 200, image/gif, original binary. GET /api/accounts/{id}
   still shows avatar "default". Restart native DEV if desired and GET again.
4. Replace using another valid GIF or PNG/JPEG/WebP. GET returns the latest
   image. Upload a TXT renamed .gif, empty file, 1025-pixel image, or GIF with
   201 frames: 400. Upload an image >10 MiB: 413. GET still returns the last
   valid upload. Do not use a real profile.
5. DELETE /api/accounts/{id}/avatar twice: 204 both times. GET returns 404;
   original avatar still equals "default". Upload a valid GIF again.
6. Soft-delete only the disposable profile via DELETE /api/accounts/{id}.
   GET portal remains 200, PUT and DELETE portal return 403. DEAD follows the
   same rules (see existing Challenge workflow; use only a disposable profile).
7. For the disposable DELETED profile, DELETE /api/accounts/{id}/permanent:
   204; GET account and portal both 404. Do not permanently delete personal
   profiles or alter any database directly. A DEAD profile cannot be
   permanently deleted; use separate disposable data for that check.

For byte-level verification in PowerShell, set $id to the disposable ID and
$file to the absolute local GIF path:

    $url = "http://127.0.0.1:8082/api/accounts/$id/avatar"
    curl.exe -sS -o NUL -w "%{http_code}" -X PUT -F "file=@$file;type=image/gif" $url
    $download = Join-Path $env:TEMP "chronix-portal49-$id.gif"
    curl.exe -sS --fail -o $download $url
    (Get-FileHash $file).Hash -eq (Get-FileHash $download).Hash

Expect 204 then True. Delete only the temporary downloaded copy if desired.
TECHR-50 connects these APIs to the Profile UI. See
[frontend integration and acceptance](../../frontend/docs/PROFILE.md#techr-50---saved-avatar-portal).
