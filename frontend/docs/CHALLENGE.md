# Challenge and weekly lifecycle

## Overview

One Challenge follows the completed Archive. The API returns an ordered list of weeks with stable server IDs and week numbers, regardless of calendar dates.

## Business rules

- Create the first week manually. New week is available from the latest closed week when no date is selected. Only the latest week can be open.
- The clock never closes a week. A warning is informational. No cancels the confirmation and leaves the week open.
- Yes closes the selected open week. One 10 h fee applies. A result below zero makes the profile DEAD. Exactly zero keeps it ACTIVE.
- ACTIVE profiles may edit a closed week without reopening it. An edit alone cannot cause death. Terminal profiles have read-only access.

## Component structure

[Workspace](../src/pages/Workspace/Workspace.tsx) controls access. [Challenge and WeeklySummary](../src/pages/Workspace/Challenge.tsx) manage navigation, entry dialogs and closing. [ApiSession](../src/ApiSession.tsx) calls the server and refreshes the workspace.

## Data flow

1. New week POSTs a date range to /weeks, returning a server-generated ID. The client reloads the list. Previous week and Next week change selection and clear the selected date.
2. The sidebar projects a close using the current balance less later weeks' net changes and any unpaid fee for the selected week.
3. Confirming POSTs /weeks/{weekId}/close. The server returns status, balance and whether the fee was charged. The dialog displays that response, not its earlier estimate.

## Validation rules

Require an ACTIVE profile and completed Archive. Reuse [shared date and ticket validation](ARCHIVE.md). Close requires the latest open week and confirmation. A closed week has no second close action.

## Edge cases

A negative balance caused by editing an older week remains visible. The user can earn more before closing the next week. The backend closes, charges once and updates status transactionally; repeated closes return charged=false. Demo mode simulates these rules locally. The confirmation prevents duplicate in-flight clicks.

## Testing instructions

1. Complete a fresh `/?demo=archive` and choose New week. Enter both dates. Expect 8 h available and a 2 h shortfall.
2. Choose Close week and No. Expect no deduction. Add a date with a 2 h ticket and confirm Close week with Yes. Expect 0 h and ACTIVE.
3. Create Week 02. Use Previous week to change the old ticket to 1.99 h. Expect -0.01 h and ACTIVE. Verify the previous week cannot close again.
4. Return to Week 02 with Next week. Confirm closing it empty. Expect -10.01 h and DEAD. Reload and verify that navigation works and edits are unavailable.
