# Database dictionary

Business tables use generated BIGINT ids; account_avatars uses its account_id as the primary key. References use scalar IDs in Java and foreign keys in PostgreSQL. Timestamps are instants. Display in Asia/Ho_Chi_Minh. Business dates have no time component.

```mermaid
erDiagram
    accounts ||--o| account_avatars : displays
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
| account_avatars | optional account_id primary key/foreign key, content_type, image_data (BYTEA, 1-10,485,760 bytes), updated_at; cascade only when the account is permanently removed |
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

## Account name length (V3, TECHR-41)

New registrations allow at most 15 Unicode code points after trimming and NFC normalization. PostgreSQL independently enforces `account_name_max_length` with `CHECK (char_length(normalize(name, NFC)) <= 15)`. Stored spaces count toward the limit; exactly 15 is allowed. This preserves the existing unique-name and ACTIVE-profile rules.

The owner explicitly approved permanent deletion of existing accounts whose NFC-normalized stored names exceed 15 characters in DEV and PROD, including all statuses. `V3__limit_account_name_length.sql` locks the affected tables, collects only the matching account IDs, deletes their storage transactions, study dates (and cascading tickets), archives, weeks and accounts in foreign-key order, and adds the constraint. Flyway performs these changes atomically. Accounts at or below the limit are untouched. V1/V2 remain unchanged. This is a one-time schema migration, not a new general-purpose deletion API.

Before upgrading, run a read-only query in the intended database and record the affected IDs:

```sql
SELECT current_database(), current_user;
SELECT id, name, status, char_length(normalize(name, NFC)) AS name_length
FROM accounts WHERE char_length(normalize(name, NFC)) > 15;
```

Back up DEV before its first V3 startup (`scripts/backup-db.ps1 -Environment dev` against the running existing stack), unless the owner explicitly waives this for disposable test data. The owner waived manual backup for the current disposable DEV data in TECHR-41; this does not authorize future deletions or bypass the PROD pre-build backup. Upgrade PROD only through the approved `main` release with the pre-build verified backup (`Chronix` shortcut or `start-prod.ps1 -Build`). Do not test destructive operations against real PROD. Existing backups remain unchanged; old backups restored to an isolated database can contain long names until V3 runs. Recovering deleted history requires restoring an appropriate pre-V3 backup into isolation; do not overwrite the live volume.

Verification on the isolated test database: run Maven tests, including `v3RemovesOnlyLongNamesAndTheirDependencies` and `postgresRejectsSixteenCharacters`. The migration test constructs a separate schema and rolls back its fixtures. After each authorized upgrade, the query above should return no affected accounts. `flyway_schema_history` should show successful V3. Run `SELECT conname FROM pg_constraint WHERE conrelid = 'accounts'::regclass AND conname = 'account_name_max_length';` to confirm enforcement.

## Portal avatar (V4, TECHR-49)

V4 only creates the new account_avatars table. It does not update existing data,
modify accounts.avatar, or copy any previous images. Existing profiles start
without a portal-specific image; their original avatar remains available as the
frontend fallback. The shared primary key enforces at most one image per
account. Soft deletion and DEAD status retain the image; permanent account
deletion cascades only to that account's image. Keep V1-V3 unchanged. See
[TECHR-49](TECHR_49_PORTAL_AVATAR.md) for contract and migration verification.
