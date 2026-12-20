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
- The Profile page displays the full name on a single line, without ellipsis. It measures the rendered text and reduces the name font size only when needed to fit the available width. On small screens the avatar sits above the identity text to preserve reading space. Status and statistics keep their own font size.
- Avatar uploads accept PNG, JPEG and WebP. The browser center-crops a square and scales it to 384 by 384. Submission waits for decoding.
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
