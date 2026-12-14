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

[App](../src/App.tsx) owns the records and selected ID. [Register](../src/pages/Register/Register.tsx) validates input. [Login](../src/pages/Login/Login.tsx) displays selection and ranking. [ProfileMenu](../src/components/layout/ProfileMenu/ProfileMenu.tsx) opens [Profile](../src/pages/Profile/Profile.tsx) or logs out.

## Data flow

1. Register trims the name, assigns a UUID and supplies an avatar. App initializes counters to zero, saves the new record and selects it on Login.
2. Login resolves the selected ID against summarized profiles. Workspace opens Archive until completion, then Challenge for active users.
3. Confirming deletion marks the raw record DELETED, records the Vietnam-local deletion date and returns to Login. The nested study records remain intact.

## Validation rules

- Compare trimmed, NFC-normalized, lowercased names across all states. Reject blank names and duplicates. The ranking table may shorten a name visually. Registration has no ten-character rule.
- Avatar uploads accept PNG, JPEG and WebP. The browser center-crops a square and scales it to 384 by 384. Submission waits for decoding.
- App checks ACTIVE before changing Archive, weeks or deletion state. Phase 5 must enforce the same checks independently of the UI.

## Edge cases

Nova and Orion are sample profiles in a fresh local session. Their names are reserved. A terminal profile with no weeks can still inspect its Archive. Ranking order never changes the selected ID.

## Testing instructions

1. In a fresh private session open `/`. Create `River`. Expect Login with River selected and further registration disabled.
2. Log in, open Profile and cancel deletion. Expect River to remain ACTIVE. Confirm deletion instead. Expect DELETED on Login.
3. Try registering ` river `. Expect a duplicate warning. Register `River Two` instead. Expect exactly one ACTIVE profile.
4. Select River again and log in. Verify history is readable and edit actions are unavailable. See [Challenge](CHALLENGE.md) for the DEAD path.
