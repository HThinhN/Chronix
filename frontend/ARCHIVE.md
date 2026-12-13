# TECHR-29 | Archive and shared study entries

Run npm.cmd run dev in frontend. Use the origin printed by Vite.

- / starts registration or login for local profiles.
- /?demo=create-archive starts with a new profile and the date range dialog.
- /?demo=archive starts with four dates, 8.0 study hours and zero Storage.
- /?demo=menu keeps the Phase 1 sample week. Its figures include a completed Archive.

Each scenario stores a separate profile list in browser localStorage under chronix.v2.*.
Reload retains changes. Use a new private browser session for clean demo data.
Data does not sync across origins, browsers or devices. Use one tab for editing.
The historical profiles and week are mock data. No backend is required.

## Behavior

Choose both dates. Their order is unrestricted. Learning dates may be outside
the range but cannot repeat within one Archive. Select a card to rename or
delete a date, or manage its tickets. Removing a date removes its tickets.

Ticket names can repeat. Positive decimal hours accept a comma or dot and
up to two decimal places. Tickets store integer hundredths of an hour.
Storage includes the current Archive total only after manual completion,
including an empty Archive. ACTIVE users can still edit all entries and the
range. DEAD and DELETED users can inspect history. Challenge week creation
is deferred to Phase 3.

## Verification

Run npm.cmd run lint and npm.cmd run build. With Playwright available to
Node and Chrome installed, run node tests/archive.cjs. It uses a fresh
browser context and serves dist files through Playwright route fulfillment.
Set TEST_URL to a running frontend origin with a trailing slash for live testing.

Manual check: complete the 8.0 h demo, return to Archive and change the
first 1.5 h ticket to 0.75 h. Expect 7.25 h after reload. Attempt to add
01 Dec 2026 again and expect a duplicate warning.
