-- Owner-approved TECHR-41 cleanup: remove only names above 15 Unicode
-- code points after NFC normalization, across every profile status.
-- Flyway executes this PostgreSQL migration in one transaction.
LOCK TABLE accounts, archives, challenge_weeks, study_dates, tickets, storage_transactions
    IN ACCESS EXCLUSIVE MODE;

CREATE TEMP TABLE chronix_v3_long_name_accounts ON COMMIT DROP AS
    SELECT id FROM accounts WHERE char_length(normalize(name, NFC)) > 15;

DELETE FROM storage_transactions
WHERE account_id IN (SELECT id FROM chronix_v3_long_name_accounts);

-- Deleting study dates cascades to their tickets through the existing FK.
DELETE FROM study_dates
WHERE archive_id IN (SELECT id FROM archives WHERE account_id IN (SELECT id FROM chronix_v3_long_name_accounts))
   OR week_id IN (SELECT id FROM challenge_weeks WHERE account_id IN (SELECT id FROM chronix_v3_long_name_accounts));

DELETE FROM archives WHERE account_id IN (SELECT id FROM chronix_v3_long_name_accounts);
DELETE FROM challenge_weeks WHERE account_id IN (SELECT id FROM chronix_v3_long_name_accounts);
DELETE FROM accounts WHERE id IN (SELECT id FROM chronix_v3_long_name_accounts);

ALTER TABLE accounts ADD CONSTRAINT account_name_max_length
    CHECK (char_length(normalize(name, NFC)) <= 15);
