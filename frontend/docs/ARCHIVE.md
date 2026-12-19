# Archive and shared study entries

## Overview

Archive records prior study before the first Challenge week. It contributes to learning statistics as tickets are entered. Its hours become available in [Storage](STORAGE.md) only on manual completion.

## Business rules

- Each profile has at most one Archive. Completing an empty Archive is allowed.
- Completion unlocks Challenge. The user creates the first week manually.
- ACTIVE profiles can change the range, dates and tickets after completion. The balance reflects the current total once. DEAD and DELETED profiles can browse only.
- Removing a date removes every ticket under it. Ticket names can repeat.

## Component structure

[ArchivePage](../src/pages/Archive/ArchivePage.tsx) holds the selected date and dialog state. [StudyDays](../src/components/study/StudyDays.tsx) displays cards. [EntryDialog](../src/components/study/EntryDialog.tsx) handles range, date, ticket and confirmation forms shared with [Challenge](CHALLENGE.md).

## Data flow

1. A new ACTIVE profile opens a range dialog. Saving creates an Archive with an empty days list.
2. Select a date to manage its tickets. The dialog emits a single date/ticket operation. [entries.ts](../src/api/entries.ts) calls the owning profile's endpoint with the server date/ticket ID; the client reloads the result after success.
3. Confirm Complete Archive to POST /archive/complete. The server credits Storage in the same transaction, and the client enters Challenge only after success and refresh.

## Validation rules

| Field | Accepted input |
| --- | --- |
| Range | Both dates required. End may precede start. |
| Learning date | Required and unique within its Archive or individual week. Dates outside the range are valid. |
| Ticket name | Nonblank after trimming. Editing preserves the ticket ID. |
| Hours | Positive decimal with a leading digit and up to two decimal places. Both 1.25 and 1,25 become 125 hundredths. |

[parseHours](../src/types/study.ts) rejects unsafe integers. The dialog also checks that replacing a ticket keeps the period total within the safe integer range. The API independently validates input. For real-mode equivalents of these demo tests, see [integration verification](API_INTEGRATION.md).

## Edge cases

Renaming a date to itself is valid. Reusing a date in another week is valid. Cancelling a deletion preserves the date and its tickets. Removing the last ticket leaves an empty date that contributes no active day.

## Testing instructions

1. Open `/?demo=create-archive` in a fresh private session. Supply both dates in reverse order. Expect the range to save.
2. Open `/?demo=archive`. Expect four dates, 8 h learned and 0 h available. Try adding 01 Dec 2026 again. Expect a duplicate warning.
3. Complete Archive and confirm. Expect Challenge to unlock with 8 h. Return to Archive and edit the first 1.5 h ticket. Try zero and 1.234 first. Both must block submission.
4. Save 0.75 h instead. Reload and inspect Storage. Expect 7.25 h. Delete the first date and confirm. Its remaining 1.75 h disappears, leaving 5.5 h.
