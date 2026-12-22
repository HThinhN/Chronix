# Profiles and session selection

## Overview

A profile owns its Archive, ordered weeks and history. Login selects a local profile without a password. Selecting a row in the login dropdown changes the preview. Press Login to enter the workspace.

## Business rules

| State | How it starts | Allowed actions |
| --- | --- | --- |
| ACTIVE | Register when no active profile exists | Edit study data, close weeks or delete the profile |
| DEAD | Confirm closing a week with a negative resulting balance | View retained history and reports |
| DELETED | Confirm Delete account | View retained history and reports; permanently delete the selected profile |

At most one profile is ACTIVE. Existing terminal profiles reserve their names until permanently deleted. Logout returns to selection and preserves the profile. Registration becomes available again after failure or soft deletion; the permanently deleted name can be reused only when registration is otherwise allowed.

## Component structure

[ApiSession](../src/ApiSession.tsx) loads profiles and owns the selected ID; [DemoSession](../src/DemoSession.tsx) handles preview records. [Register](../src/pages/Register/Register.tsx) validates input. [Login](../src/pages/Login/Login.tsx) displays selection and ranking. [ProfileMenu](../src/components/layout/ProfileMenu/ProfileMenu.tsx) opens [Profile](../src/pages/Profile/Profile.tsx) or logs out.

## Data flow

1. Register trims and NFC-normalizes the name, validates the 15-character limit and supplies an avatar. POST /api/accounts creates the profile and returns its database ID; reload the directory and select it on Login.
2. Login retrieves the selected account, reports and related records from the backend. Workspace opens Archive until completion, then Challenge for active users.
3. Confirming deletion sends DELETE /api/accounts/{id}; the backend marks it DELETED, records the Vietnam-local deletion date and the client reloads Login. The nested study records remain intact.
4. A DELETED profile has a separate Permanently Delete Account action. Cancel closes the confirmation; Delete Permanently sends DELETE /api/accounts/{id}/permanent. After 204, reload the directory and ranking, clear profile detail, and select an existing profile (ACTIVE preferred) on Login or show First Launch when empty. The demo removes the selected record from its own browser namespace, without API calls.

## Validation rules

- Compare trimmed, NFC-normalized, lowercased names across all states. Reject blank names, duplicates and names longer than 15 Unicode code points after normalization. The form disables submission and shows a validation error rather than silently shortening a name. Exactly 15 is allowed. PostgreSQL and the API independently enforce the limit. Ranking keeps the name on one line.
- The Profile page displays the full name on a single line, without ellipsis. It measures the rendered text and reduces the name font size only when needed to fit the available width. The account avatar lives in a separate Avatar Portal panel; on small screens the panels stack vertically. Status and statistics keep their own font size.
- Register still accepts PNG, JPEG and WebP. It center-crops a square and scales it to 384 by 384. The Profile has a separate preview dialog for PNG, JPEG, WebP and GIF without cropping or flattening animation. The preview limits are 10 MiB, 1024 × 1024 pixels and 200 GIF frames. Unsaved previews are session-only and discarded when leaving Profile. In normal API sessions, Save Avatar persists only the separate portal image.
- The UI disables study editing for terminal profiles; the API independently enforces ACTIVE, uniqueness and record ownership. Permanent deletion independently requires DELETED. Local profile selection is not authenticated.

## Edge cases

Nova and Orion are only sample profiles in explicit demos. Normal Login lists database profiles; no sample records are inserted. A terminal profile with no weeks can still inspect its Archive. Ranking order never changes the selected ID.

## Testing instructions

1. In a disposable development database with no ACTIVE profile, start both servers and open `/`. Create a unique name, for example `River38`. Expect Login with River38 selected and further registration disabled.
2. Log in, open Profile and cancel deletion. Expect River38 to remain ACTIVE. Confirm deletion instead. Expect DELETED on Login.
3. Try registering ` river38 `. Expect a duplicate warning. Register `River38 Two` instead. Expect exactly one ACTIVE profile.
4. Select River38 again and log in. Verify history is readable and edit actions are unavailable. See [Challenge](CHALLENGE.md) for the DEAD path.
5. Follow the isolated [TECHR-36 verification](../../backend/docs/TECHR_36_PERMANENT_DELETION.md) for cancellation, irreversible removal, name reuse and server errors. Never use a personal profile for destructive tests.
6. In a disposable environment with no ACTIVE profile, enter `1234567890123456` and expect an error and disabled Create profile. Remove the last digit; the 15-character name can be registered if unique. Verify Login and Statistics show it without ellipsis or wrapping.
7. Open Profile for a short name, `ComposeTest`, and a 15-character name such as `WWWWWWWWWWWWWWW` using disposable test records. Resize the window from desktop to narrow mobile and back; each complete name remains on one line and does not overlap the statistics. The font grows back when space is available.

## TECHR-48 — Profile redesign (frontend only)

The approved layout has an Avatar Portal and Profile Information panel (approximately 55:45 on desktop; stacked on narrow screens). The avatar represents the account itself, not a separate pet. Existing built-in avatars render within the portal. The main account avatar is unchanged by the portal. Active days and total learning time always appear; the native Learning details disclosure contains week/deletion date and Storage balance. Reduced-motion preferences disable the decorative portal animation, not uploaded GIF playback.

[AvatarPortal](../src/pages/Profile/AvatarPortal.tsx) displays the image with contain sizing, decorative CSS rings and a fallback icon. [AvatarDialog](../src/pages/Profile/AvatarDialog.tsx) validates a local file via [avatarValidation](../src/pages/Profile/avatarValidation.ts), decodes it and creates a temporary object URL; the browser renders the GIF directly. Preview in Portal creates a separate temporary URL; Discard Preview and leaving Profile release it. Previewing itself never writes to API or browser storage. Explicit demo sessions remain preview-only. Change Avatar is disabled for DEAD/DELETED. Existing Delete Account and Permanently Delete Account actions are unchanged.

### Review checklist

Open the frontend through Vite or DEV. Use an isolated demo (fresh private window, URL /?demo=profile), with no backend required. Never use real profiles for destructive checks.

1. Verify the two panels, account name and status, always-visible metrics and Learning details toggle. Resize to 390 and 320 pixels; panels stack without clipping.
2. Click Change Avatar, select a local transparent GIF (for example Ashura.gif). Preview in Portal must show animated content in full; the footer marks it Not saved. The global header retains the saved avatar. Discard Preview restores the original; selecting again and returning using Back also discards it.
3. Try a TXT file renamed to GIF, a zero-byte or corrupted GIF, a file larger than 10 MiB, and images over 1024 pixels or GIFs over 200 frames. Expect an error, no new preview, and the previous saved avatar unchanged. Valid boundary files remain eligible, subject to browser decoding.
4. Open Change Avatar and Cancel or press Escape. No change. Close while preview is loading; late results must not apply.
5. Log out (via header menu), select Orion (DEAD) and Nova (DELETED) in a fresh demo. Change Avatar is disabled. DEAD cannot delete its account; DELETED retains Permanently Delete Account. Cancel the confirmation without deleting.
6. Run npm.cmd run lint, npm.cmd run build and node --experimental-strip-types --test tests/avatar-validation.test.mjs from frontend. Register continues to accept static images; portal changes never synchronize to the header/ranking avatar.

## TECHR-49 - backend foundation

The optional persisted portal image is now separate from accounts.avatar.
TECHR-49 provided backend storage; TECHR-50 connects it to the Profile UI.
See [API contract](../../backend/docs/TECHR_49_PORTAL_AVATAR.md).


## TECHR-50 - Saved Avatar Portal

Normal API sessions load the optional image only when Profile opens. The same
API environment validation used by JSON requests also applies to binary GET,
multipart PUT and DELETE. GET 404 after environment validation means no saved
portal image; the original account avatar is displayed. Other failures show an
error and Retry, with portal mutations disabled until a successful load.

- **Change Avatar** selects and validates a local image with the existing limits
  (PNG, JPEG, WebP or GIF; 10 MiB; 1024 x 1024; 200 GIF frames). **Preview in Portal**
  displays a temporary object URL. **Discard Preview**, Cancel and leaving the
  Profile discard unsaved changes.
- **Save Avatar** sends the original File as the multipart `file` part. The
  browser supplies the multipart boundary. After HTTP 204, the UI reloads the
  binary image and releases the unsaved preview. Original GIF bytes are preserved.
  If an upload is rejected, the preview remains unsaved and the previous stored
  image is unaffected. A timeout, environment conflict or server failure may mean
  a write already committed; the preview is cleared and GET reconciles state before
  another write. The error is displayed instead of claiming success.
- **Remove Avatar** appears only when an ACTIVE API profile has a saved portal
  image and no unsaved preview. Confirm Remove to delete only the portal row;
  Cancel makes no request. After 204 and GET 404, the main avatar is visible again.
- Read-only DEAD/DELETED profiles can view their saved Portal but cannot change
  or remove it. Header, Login, ranking and learning records retain existing data.
  API mode never persists portal files to localStorage; demo mode remains local
  preview only. Blob URLs are revoked upon replacement, reload or unmount.

### DEV manual acceptance

Use a disposable DEV profile, not PROD or the automated TEST database. From
repository root start DEV using the existing start-dev shortcut (builds the
current local branch); open `http://chronix-dev/`. If using native development,
start the backend with dev profile and use `http://localhost:5173/`; verify backend
identity at `http://127.0.0.1:8082/actuator/info` first. If an existing ACTIVE DEV
profile is valuable, do not delete it to create a test account.

1. Log in to an ACTIVE disposable profile with no portal image; open Profile.
   Expect the existing main avatar and Change Avatar. Open the picker, choose
   a valid GIF, preview, discard. The main avatar returns; no save occurred.
2. Preview a valid GIF again, click Save Avatar. Expect Avatar saved and the
   animated image. Navigate Back then Profile, log out/in, and refresh/login:
   the same portal image loads. Header, Login, Statistics and study data remain
   unchanged. Replace the GIF with another valid image and repeat the reload.
3. Choose an invalid image (TXT renamed GIF), over 10 MiB, over 1024 pixels or
   more than 200 frames. Expect a validation error and no change to saved image.
   Valid exact limits are permitted if browser/server decoding succeeds.
4. Remove Avatar then Cancel: no change. Confirm Remove: account avatar returns
   and remains after login/reload. The account and learning history still exist.
5. For a disposable DELETED or DEAD profile with a saved image, log in and open
   Profile; image visible, Change Avatar disabled, no Remove/Save action. Never
   delete a personal account for this check. Existing deletion rules remain.
6. With browser DevTools offline or a blocked avatar GET, re-open Profile from
   the workspace: loading fails, Retry shown, Change disabled. Restore connection
   and Retry; stored image returns. A server-rejected save must not claim success.
7. Open `/?demo=profile` in a fresh private window: preview/discard remains available;
   Save/Remove are absent and no backend avatar requests occur. Close private window.
8. Clean up the disposable ACTIVE profile by removing its portal image if desired.
   Only soft-delete/permanently delete a disposable account if explicitly intended;
   never reset DEV, TEST or PROD as part of this ticket.

### Automated checks

From frontend, run `npm.cmd run lint`, `npm.cmd run build`, and
`node --experimental-strip-types --test tests/*.test.mjs`. For browser contract
checks run `npm.cmd exec -- vite build --mode e2e` then
`node tests/portal-integration.cjs` (Node 22+, Windows Edge by default; set
`CHRONIX_TEST_BROWSER` to an installed Chromium browser executable if needed).
The test replaces fetch with an in-memory fixture and never calls a real API.
Run `npm.cmd run build` afterwards to restore the normal production build output.
Real DEV/database persistence and animated playback still require manual acceptance.

### TECHR-50 follow-up: 10 MiB uploads

Maximum Portal file size is 10,485,760 bytes for all four supported formats.
The dimensions and frame limits are unchanged. Flyway V5 expands only the
existing size constraint. Spring and both Nginx layers accept 11 MiB requests
for multipart overhead. Restart/rebuild DEV before testing. If the independently
running shared gateway still uses its old configuration, stop PROD first (if
running), then from the repository root run:

    docker compose -f compose.gateway.yaml restart gateway

This restarts only the gateway, not either database; never remove volumes.
Alternatively, test through the direct Compose DEV URL http://localhost:5173/
without restarting the shared gateway. Test through http://chronix-dev/ after
restarting the gateway to verify the full path. In a disposable DEV account,
preview and save a valid GIF larger than 8 MiB but no larger than 10 MiB;
refresh/re-enter Profile and confirm it still animates. Try a valid GIF over
10 MiB and expect rejection before upload, with the saved image unchanged.
After confirming that the original account avatar is unchanged, remove only
the disposable portal image if desired. Do not test against PROD.
