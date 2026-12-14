# TECHR-29 | Archive and shared study entries

Run npm.cmd run dev in frontend. Use the origin printed by Vite.

- / starts registration or login for local profiles.
- /?demo=create-archive starts with a new profile and the date range dialog.
- /?demo=archive starts with four dates, 8.0 study hours and zero Storage.
- /?demo=menu keeps the Phase 1 sample week. Its figures include a completed Archive.

The browser uses these localStorage keys on each origin.

| URL | Key |
| --- | --- |
| / | chronix.v2.local |
| /?demo=create-archive | chronix.v2.create-archive |
| /?demo=archive | chronix.v2.archive |
| /?demo=menu, /?demo=login, /?demo=profile | chronix.v2.preview |

Reload retains changes. Use a new private browser session for clean demo data.
Data does not sync across origins, browsers or devices. Use one tab for editing.
Nova and Orion are sample profiles. Deleted profiles retain their history
and their names remain reserved. No backend is required.

If saved profiles cannot be read, Chronix blocks edits to prevent overwriting
history. Check storage permissions and use **Try again**. If the error persists,
preserve the original value before troubleshooting. Retry only reads the data.
If a write fails, the browser warns that edits are temporary until reload.

## Behavior

Choose both dates. Their order is unrestricted. Learning dates may be outside
the range but cannot repeat within one Archive. Select a card to rename or
delete a date, or manage its tickets. Removing a date removes its tickets.

Ticket names can repeat. Positive decimal hours accept a comma or dot and
up to two decimal places. Tickets store integer hundredths of an hour.
Storage includes the current Archive total only after manual completion,
including an empty Archive. ACTIVE users can still edit all entries and the
range. DEAD and DELETED users can inspect history. After completion, select New week and enter both dates.
Only the latest open week can close. Yes deducts 10 h once. A negative
closing balance ends the challenge. Editing history alone never ends it.
Use Previous week and Next week to review history. The sidebar shows
the current balance and the selected week's recalculated closing balance.
The preview includes sample history and a 2 h opening adjustment.

Run node tests/challenge.cjs after building to verify the weekly lifecycle.

## Verification

Run npm.cmd run lint and npm.cmd run build. With Playwright available to
Node and Chrome installed, run node tests/archive.cjs. It uses a fresh
browser context and serves dist files through Playwright route fulfillment.
Set TEST_URL to a running frontend origin with a trailing slash for live testing.

The suite covers profile switching, read-only history, duplicate names,
demo isolation, invalid saved data and retry, date and ticket validation,
responsive cards, completion and balance recalculation. It modifies storage
only within a disposable browser context.

Manual check: complete the 8.0 h demo, return to Archive and change the
first 1.5 h ticket to 0.75 h. Expect 7.25 h after reload. Attempt to add
01 Dec 2026 again and expect a duplicate warning.
