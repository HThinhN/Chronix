# Statistics, reports and ranking

## Overview

Statistics describes the selected profile. Daily and Weekly explain its totals. Ranking compares every profile, including DEAD and DELETED, using the same table as Login.

## Business rules

| Metric | Calculation for profiles with complete records |
| --- | --- |
| Total learning time | All Archive tickets, even before completion, plus all Challenge tickets before fees |
| Active days | Distinct calendar dates with at least one ticket across all periods |
| Total tickets | Count every ticket, including repeated names |
| Total weeks | Count open and closed Challenge weeks |
| Closed weeks | Count only closed weeks |
| Daily average | Total learning time divided by active days |
| Weekly average | Gross learning hours in closed weeks divided by closed weeks, including empty closed weeks |

Ranking sorts by learning time descending and then active days descending. Exact ties use ascending server profile ID and receive consecutive positions. Demo mode retains input order.

## Component structure

[ApiSession](../src/ApiSession.tsx) loads server statistics and ranking through [model.ts](../src/api/model.ts); [reports.ts](../src/utils/reports.ts) computes summaries only in demos. [Reports](../src/pages/Workspace/Reports.tsx) switches Daily, Weekly and Ranking views. [Ranking](../src/pages/Login/Ranking.tsx) is shared with [Login](../src/pages/Login/Login.tsx).

## Data flow

GET /statistics returns totals, distinct nonempty dates, averages and weekly rows newest first. GET /api/ranking provides global rank order. The client maps decimal values into hundredths for display and preserves the separate picker order.

## Validation rules

An empty denominator yields zero. Round averages to the nearest hundredth of an hour. Do not subtract fees from learning time. Profile status affects editing permissions only. The shared ranking table displays the first 15 visible characters of each profile name on one line without adding an ellipsis. The Profile column grows to fit the displayed name. On narrow screens, the table scrolls horizontally inside its panel rather than wrapping or clipping the name. The original full name remains unchanged and is available on hover.

## Edge cases

- Two records for the same date across different periods count once toward active days but include every ticket.
- Legacy demo profiles may carry earlier learning minutes and a nonzero active-day count. The latter takes precedence over computed distinct dates. Counts of weeks and tickets reflect available detail only. The UI flags this limitation.

## Testing instructions

1. Open a fresh `/?demo=archive`. Expect 8 h learned, four active days, six tickets, a 2 h daily average and zero weekly average.
2. Complete Archive. Create Week 01 with a 2 h ticket on 01 Dec 2026 and close it. Add an open Week 02 with 3 h on 07 Dec 2026.
3. Expect 13 h learned, five active days, eight tickets, two weeks, one closed week, 2.6 h daily average and 2 h weekly average. [Storage](STORAGE.md) should show 3 h.
4. Daily should show three tickets totaling 4.5 h on 01 Dec. Weekly should show Week 02 first with no fee. Compare Ranking with Login after logout. Expect identical order and values.
5. In a disposable demo profile, compare a short name, a 15-character name (`WWWWWWWWWWWWWWW`) and a longer name (`ComposeDeveloper`). The Ranking table on Login and Statistics shows up to 15 characters (`ComposeDevelope`) on one line with no ellipsis; the full name appears on hover. Resize to a narrow viewport: scroll the table horizontally if needed; the name stays on one line without covering adjacent columns. The original profile name is not modified.
