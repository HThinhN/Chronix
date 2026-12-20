# Storage and running balances

## Overview

Storage measures hours available to pay future weekly fees. [Statistics](STATISTICS.md) measures learning before fees. The Storage screen shows the current server balance, the period summary and signed transaction history, newest first.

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

[Study helpers](../src/types/study.ts) define total, weekFee and weekNet. [model.ts](../src/api/model.ts) maps the ledger and statistics responses. [summarize](../src/utils/reports.ts) builds running balances only for demo data. [Reports](../src/pages/Workspace/Reports.tsx) renders the dashboard and period table. [Challenge](../src/pages/Workspace/Challenge.tsx) displays the selected week's projection.

## Data flow

1. GET /storage returns exact eligible balance and ledger history. GET /statistics returns period summaries and archive credit.
2. Map the amounts to integer hundredths and retain each server-calculated ending balance.
3. Reverse the rows for presentation. Total earned includes eligible Archive and Challenge hours. Opening adjustments and fees are separate.
4. On an edit, refresh both endpoints; the backend records a signed adjustment and recomputes the report. Demo mode recomputes locally.

## Validation rules

Amounts use integer hundredths internally. One weekly fee is 1000 units. A projected fee in Challenge has no effect on current Storage until confirmed. Preserve zero and negative results. Only the [close transition](CHALLENGE.md) can cause DEAD.

## Edge cases

- The menu demo includes a 2 h opening adjustment. Its starting 21.5 h balance includes information outside the visible periods.
- A completed empty Archive can show a zero-credit row. No eligible periods and no opening amount produce the empty screen.
- Editing history updates calculated period rows but retains signed ledger entries with timestamps displayed in Vietnam time. Demo mode has no transaction log.

## Testing instructions

1. In a fresh private session open `/?demo=archive`. Verify no transactions and a 0 h balance. Complete Archive and verify 8 h.
2. Create Week 01 with 2 h and close it. Create Week 02 with 3 h and leave it open. Expect Total earned 13 h, Week fees -10 h and Current balance 3 h.
3. Edit the closed ticket from 2 h to 4 h. Expect Week 01 to end at 2 h and Week 02 at 5 h. Reload. Expect the same balances and one fee.
4. Open `/?demo=menu` in a clean preview session. Verify 21.5 h. The earlier Archive demo should still show 5 h.
