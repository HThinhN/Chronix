CREATE TABLE accounts (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name text NOT NULL CHECK (btrim(name) <> ''),
    avatar text NOT NULL,
    status text NOT NULL CHECK (status IN ('ACTIVE','DEAD','DELETED')),
    deleted_on date,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((status = 'DELETED') = (deleted_on IS NOT NULL))
);
CREATE UNIQUE INDEX reserved_name ON accounts (lower(normalize(btrim(name), NFC)));
CREATE UNIQUE INDEX one_active ON accounts (status) WHERE status = 'ACTIVE';

CREATE TABLE archives (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    account_id bigint NOT NULL UNIQUE REFERENCES accounts,
    start_date date NOT NULL,
    end_date date NOT NULL,
    completed boolean NOT NULL DEFAULT false,
    UNIQUE (account_id, id)
);

CREATE TABLE challenge_weeks (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    account_id bigint NOT NULL REFERENCES accounts,
    week_number integer NOT NULL CHECK (week_number > 0),
    start_date date NOT NULL,
    end_date date NOT NULL,
    closed boolean NOT NULL DEFAULT false,
    UNIQUE (account_id, week_number),
    UNIQUE (account_id, id)
);
CREATE UNIQUE INDEX one_open_week ON challenge_weeks (account_id) WHERE NOT closed;

-- Calendar boundaries are descriptive. They never trigger a charge.
CREATE TABLE study_dates (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    archive_id bigint REFERENCES archives,
    week_id bigint REFERENCES challenge_weeks,
    study_date date NOT NULL,
    CHECK (num_nonnulls(archive_id, week_id) = 1),
    UNIQUE (archive_id, study_date),
    UNIQUE (week_id, study_date)
);

CREATE TABLE tickets (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    study_date_id bigint NOT NULL REFERENCES study_dates ON DELETE CASCADE,
    name text NOT NULL CHECK (btrim(name) <> ''),
    hours numeric(18,2) NOT NULL CHECK (hours > 0 AND hours <> 'NaN')
);
CREATE INDEX tickets_by_date ON tickets (study_date_id);

CREATE TABLE storage_transactions (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    account_id bigint NOT NULL REFERENCES accounts,
    archive_id bigint,
    week_id bigint,
    kind text NOT NULL CHECK (kind IN ('ARCHIVE_CREDIT','WEEK_CREDIT','WEEKLY_FEE','ADJUSTMENT')),
    amount numeric(18,2) NOT NULL CHECK (amount <> 'NaN'),
    created_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (account_id, archive_id) REFERENCES archives (account_id, id),
    FOREIGN KEY (account_id, week_id) REFERENCES challenge_weeks (account_id, id),
    CHECK (num_nonnulls(archive_id, week_id) = 1),
    CHECK (kind <> 'ARCHIVE_CREDIT' OR (archive_id IS NOT NULL AND amount >= 0)),
    CHECK (kind <> 'WEEK_CREDIT' OR (week_id IS NOT NULL AND amount > 0)),
    CHECK (kind <> 'WEEKLY_FEE' OR (week_id IS NOT NULL AND amount = -10))
);
CREATE UNIQUE INDEX one_weekly_fee ON storage_transactions (week_id) WHERE kind = 'WEEKLY_FEE';
CREATE UNIQUE INDEX one_archive_credit ON storage_transactions (archive_id) WHERE kind = 'ARCHIVE_CREDIT';
CREATE INDEX account_history ON storage_transactions (account_id, id);
