# Profiles and session selection

## Overview

A profile owns its Archive, ordered weeks and history. Login selects a local profile without a password. Selecting a row in the login dropdown changes the preview. Press Login to enter the workspace.

## Business rules

| State | How it starts | Allowed actions |
| --- | --- | --- |
| ACTIVE | Register when no active profile exists | Edit study data, close weeks or delete the profile |
| DEAD | Confirm closing a week with a negative resulting balance | View retained history and reports |
| DELETED | Confirm Delete account | View retained history and reports |

At most one profile is ACTIVE. Both terminal states reserve their names. Logout returns to selection and preserves the profile. Registration becomes available again after failure or deletion.

## Component structure

[ApiSession](../src/ApiSession.tsx) loads profiles and owns the selected ID; [DemoSession](../src/DemoSession.tsx) handles preview records. [Register](../src/pages/Register/Register.tsx) validates input. [Login](../src/pages/Login/Login.tsx) displays selection and ranking. [ProfileMenu](../src/components/layout/ProfileMenu/ProfileMenu.tsx) opens [Profile](../src/pages/Profile/Profile.tsx) or logs out.

## Data flow

1. Register trims the name and supplies an avatar. POST /api/accounts creates the profile and returns its database ID; reload the directory and select it on Login.
2. Login retrieves the selected account, reports and related records from the backend. Workspace opens Archive until completion, then Challenge for active users.
3. Confirming deletion sends DELETE /api/accounts/{id}; the backend marks it DELETED, records the Vietnam-local deletion date and the client reloads Login. The nested study records remain intact.

## Validation rules

- Compare trimmed, NFC-normalized, lowercased names across all states. Reject blank names and duplicates. The ranking table may shorten a name visually. Registration has no ten-character rule.
- Avatar uploads accept PNG, JPEG and WebP. The browser center-crops a square and scales it to 384 by 384. Submission waits for decoding.
- The UI disables editing for terminal profiles; the API independently enforces ACTIVE, uniqueness and ownership.

## Edge cases

Nova and Orion are only sample profiles in explicit demos. Normal Login lists database profiles; no sample records are inserted. A terminal profile with no weeks can still inspect its Archive. Ranking order never changes the selected ID.

## Testing instructions

1. In a disposable development database with no ACTIVE profile, start both servers and open `/`. Create a unique name, for example `River38`. Expect Login with River38 selected and further registration disabled.
2. Log in, open Profile and cancel deletion. Expect River38 to remain ACTIVE. Confirm deletion instead. Expect DELETED on Login.
3. Try registering ` river38 `. Expect a duplicate warning. Register `River38 Two` instead. Expect exactly one ACTIVE profile.
4. Select River38 again and log in. Verify history is readable and edit actions are unavailable. See [Challenge](CHALLENGE.md) for the DEAD path.
