-- Expand only the existing size constraint; preserve all avatar and account data.
ALTER TABLE account_avatars
    DROP CONSTRAINT account_avatars_image_data_check,
    ADD CONSTRAINT account_avatars_image_data_check
        CHECK (octet_length(image_data) BETWEEN 1 AND 10485760);
