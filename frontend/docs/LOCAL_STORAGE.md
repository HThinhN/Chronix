# Persistence and demo isolation

## Normal mode

The root URL and unrecognized demo values use [ApiSession](../src/ApiSession.tsx). PostgreSQL is the source of truth. The client loads profiles from REST APIs and refreshes after a successful write. A backend failure displays an error and Retry; it never falls back to localStorage or sample profiles.

TECHR-38 intentionally does not import, remove or change the old `chronix.v2.local` key. Old browser records will not appear in the normal app. Retain them for a separate, explicitly approved migration if one is ever needed.

## Explicit previews

| Entry URL | Key | Initial behavior |
| --- | --- | --- |
| `/?demo=create-archive` | `chronix.v2.create-archive` | Empty Archive setup |
| `/?demo=archive` | `chronix.v2.archive` | Four dates, 8 h learned and zero Storage |
| `/?demo=menu`, `/?demo=login`, `/?demo=profile` | `chronix.v2.preview` | Same preview records, different entry screens |
| `/?demo=history` | `chronix.v2.demo-history` | Disposable profile-history walkthrough; no ACTIVE profile initially |

[DemoSession](../src/DemoSession.tsx) reads only the selected demo key and uses [readProfiles](../src/utils/readProfiles.ts) to check nested records. No API requests are made. Old preview opening amounts are preserved. Demo writes persist only within the selected namespace and browser origin; a new private browser session starts with fresh demo fixtures. A write error warns that the changes are in memory only.

TECHR-42 changes the recommended hostnames, so the new URLs have separate browser storage from the old localhost URLs. No old demo data is copied or removed; revisit the old URL to recover it. PostgreSQL records are unaffected.

## Test

1. On a disposable browser origin record the old key's value, open the normal app and refresh. Verify the value is unchanged and only server profiles are shown.
2. Open `/?demo=archive` with the backend stopped. Add a ticket, reload, and confirm it remains in this demo.
3. Open `/?demo=create-archive` or the normal URL again. The added sample ticket must not appear there.
4. Only in the isolated preview browser, copy the demo key's value, replace it with `[]`, and reload. The recovery screen must leave the bad value unchanged. Restore the copied value and choose Try again.
