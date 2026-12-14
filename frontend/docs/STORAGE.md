# Storage and running balances

## Overview

Storage measures hours available to pay future weekly fees. [Statistics](STATISTICS.md) measures learning before fees. The Storage screen shows a current balance and a period summary, newest first.

## Business rules

For a new profile the opening balance is zero. For each period in creation order:

| Period | Amount added to the previous balance |
| --- | --- |
| Incomplete Archive | Zero |
| Completed Archive | Current sum of its tickets |
| Open week | Current sum of its tickets |
| Closed week | Current sum of its tickets minus 10 h |

With an 8 h completed Archive, a closed 2 h week and an open 3 h week, the user has learned 13 h and has 3 h available. The closed week's ending balance is 0 h.

## Component structure

[Study helpers](../src/types/study.ts) define total, weekFee and weekNet. [summarize](../src/utils/reports.ts) builds each running balance. [Reports](../src/pages/Workspace/Reports.tsx) renders the dashboard and period table. [Challenge](../src/pages/Workspace/Challenge.tsx) displays the selected week's projection.

## Data flow

1. Convert any legacy opening balance from minutes to hundredths of an hour. Add eligible Archive credit.
2. Iterate weeks from oldest to newest, adding earned hours and subtracting the fee only when closed. Keep each resulting balance for display.
3. Reverse the rows for presentation. Total earned includes eligible Archive and Challenge hours. Opening adjustments and fees are separate.
4. On an edit, recompute from raw records. Never feed the previous displayed balance back as the next opening balance.

## Validation rules

Amounts use integer hundredths internally. One weekly fee is 1000 units. A projected fee in Challenge has no effect on current Storage until confirmed. Preserve zero and negative results. Only the [close transition](CHALLENGE.md) can cause DEAD.

## Edge cases

- The menu demo includes a 2 h opening adjustment. Its starting 21.5 h balance includes information outside the visible periods.
- A completed empty Archive can show a zero-credit row. No eligible periods and no opening amount produce the empty screen.
- Editing history replaces calculated rows. Phase 4 has no timestamped transaction log. A future audit log must record changes separately and avoid charging again when recomputing periods.

## Testing instructions

1. In a fresh private session open `/?demo=archive`. Verify no transactions and a 0 h balance. Complete Archive and verify 8 h.
2. Create Week 01 with 2 h and close it. Create Week 02 with 3 h and leave it open. Expect Total earned 13 h, Week fees -10 h and Current balance 3 h.
3. Edit the closed ticket from 2 h to 4 h. Expect Week 01 to end at 2 h and Week 02 at 5 h. Reload. Expect the same balances and one fee.
4. Open `/?demo=menu` in a clean preview session. Verify 21.5 h. The earlier Archive demo should still show 5 h.
