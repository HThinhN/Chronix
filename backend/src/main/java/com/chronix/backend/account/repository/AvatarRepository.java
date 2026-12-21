package com.chronix.backend.account.repository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
@RequiredArgsConstructor
public class AvatarRepository {
    private final JdbcTemplate jdbc;

    public record Image(String contentType, byte[] data) {}

    public Optional<Image> find(long accountId) {
        return jdbc.query("select content_type, image_data from account_avatars where account_id = ?",
                (rs, row) -> new Image(rs.getString(1), rs.getBytes(2)), accountId).stream().findFirst();
    }

    public void save(long accountId, Image image) {
        jdbc.update("""
                insert into account_avatars(account_id, content_type, image_data)
                values (?, ?, ?)
                on conflict (account_id) do update set
                    content_type = excluded.content_type,
                    image_data = excluded.image_data,
                    updated_at = now()
                """, accountId, image.contentType(), image.data());
    }

    public void remove(long accountId) {
        jdbc.update("delete from account_avatars where account_id = ?", accountId);
    }
}
