# Browser persistence and demo isolation

## Overview

Each browser origin has its own localStorage. Scheme, host and port all matter. A different browser, device or Vite port can appear empty. The Phase 4 client does not synchronize records with PostgreSQL.

## Business rules

| Entry URL | Storage key | Initial behavior without saved data |
| --- | --- | --- |
| `/` | `chronix.v2.local` | First launch with Nova and Orion available as history after registration |
| `/?demo=create-archive` | `chronix.v2.create-archive` | Empty Archive setup |
| `/?demo=archive` | `chronix.v2.archive` | Four dates, 8 h learned and zero balance |
| `/?demo=menu`, `/?demo=login`, `/?demo=profile` | `chronix.v2.preview` | Same preview records, different entry screens |

A recognized demo URL selects a namespace. Reopening it does not reset saved changes. An unrecognized demo value uses the local namespace. Use a fresh private session for experiments.

## Component structure

[App](../src/App.tsx) chooses the key, seeds missing data and persists changes. [readProfiles](../src/utils/readProfiles.ts) parses and checks stored records. [Profile types](../src/types/profile.ts) and [study types](../src/types/study.ts) describe nested data. [Sample profiles](../src/mocks/profiles.ts) supply preview totals.

## Data flow

1. Read the selected key. A missing key allows initial records. Invalid saved data opens a blocking recovery screen.
2. Raw profiles contain identity, status, optional Archive and weeks. Days contain tickets with integer hundredths. Legacy opening amounts use minutes.
3. App converts older preview totals into sample weeks when needed. It subtracts the generated contributions from the opening amounts to avoid duplication.
4. Each write serializes the raw profile array as JSON. App computes summaries for display separately. Screen and selection state are transient.

## Validation rules

The reader checks a nonempty array, unique IDs, known statuses, at most one ACTIVE profile, finite counters, nested record shapes and positive safe integer ticket amounts. Weeks require a completed Archive. Only the last week may be open. These checks do not enforce every form rule.

## Edge cases

- On read failure preserve the original value before troubleshooting. Try again rereads the key without overwriting it.
- On write failure a warning appears and changes remain in memory. Reload can lose them. Preserve unsaved entries before leaving.
- Use one editing tab. A later full-array write can overwrite another tab's edits. Demo records and existing user data need an explicit migration decision before Phase 5.

## Testing instructions

1. In a fresh private session open `/?demo=archive`. Add a ticket and reload. Expect the change to persist.
2. Open `/?demo=create-archive` at the same origin. Expect an empty setup. Return to the Archive demo and verify the new ticket remains.
3. For a recovery test use only a disposable private session. In browser storage tools copy the saved value of `chronix.v2.archive`, replace it with `[]` and reload. Expect Unable to load profiles and an unchanged invalid value.
4. Restore the copied value and choose Try again. Expect the saved profile to load. Leave normal browser data untouched.
