-- Optional portal image, separate from the original account avatar and history.
CREATE TABLE account_avatars (
    account_id bigint PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
    content_type text NOT NULL CHECK (content_type IN ('image/gif', 'image/png', 'image/jpeg', 'image/webp')),
    image_data bytea NOT NULL CHECK (octet_length(image_data) BETWEEN 1 AND 8388608),
    updated_at timestamptz NOT NULL DEFAULT now()
);
