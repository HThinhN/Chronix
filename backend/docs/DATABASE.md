# Database dictionary

Every table uses a generated BIGINT id. References use scalar IDs in Java and foreign keys in PostgreSQL. Timestamps are instants. Display in Asia/Ho_Chi_Minh. Business dates have no time component.

```mermaid
erDiagram
    accounts ||--o| archives : owns
    accounts ||--o{ challenge_weeks : opens
    archives |o--o{ study_dates : contains
    challenge_weeks |o--o{ study_dates : contains
    study_dates ||--o{ tickets : groups
    accounts ||--o{ storage_transactions : records
    archives |o--o{ storage_transactions : contributes
    challenge_weeks |o--o{ storage_transactions : contributes
```

| Table | Fields and invariants |
|---|---|
| accounts | name reserved across existing states until permanent deletion, avatar, status (one ACTIVE globally), deleted_on only for DELETED, created_at |
| archives | unique account_id, start_date, end_date, manual completed flag |
| challenge_weeks | account_id, positive week_number per account, start_date, end_date, closed flag, at most one open per account |
| study_dates | study_date unique within exactly one archive_id or week_id, no calendar range checks |
| tickets | study_date_id, repeatable name, positive hours in hundredths, removed with parent date |
| storage_transactions | account_id, exactly one matching archive_id or week_id, kind, signed amount in hours, created_at |

ARCHIVE_CREDIT records initial completion once. WEEK_CREDIT adds study hours. ADJUSTMENT records subsequent differences. WEEKLY_FEE is -10 once per week. Example: 8 + 2 - 10 = 0. Ticket 2 must write the ledger and related changes atomically, normalize names before saving and reject excess decimal places before database rounding. A negative adjustment alone never ends a challenge.

[Integration tests](../src/test/java/com/chronix/backend/BackendApplicationTests.java) cover repository reload, global ACTIVE uniqueness, duplicate fees and documentation endpoints.

## Account names (V2)

TECHR-36 keeps the existing reserved-name index and all foreign keys. A DELETED account's permanent removal runs in one transaction: lock and check the account; delete Storage transactions; delete the account's study dates (existing foreign key cascades tickets); delete its Archive and Challenge weeks; delete the account. Existing backups and other accounts are untouched. No schema migration is needed.

Account.setName trims JavaScript whitespace at both ends, rejects blank names and normalizes Unicode to NFC. The SQL function account_name_key also lowercases the comparison key. The reserved_name index applies across all states. SQL inserts keep the original display text. Internal spaces remain significant.

V2 does not rewrite existing rows. If old names are blank or collide, resolve them with the owner before retrying. Never modify V1 or repair its checksum for this change.
