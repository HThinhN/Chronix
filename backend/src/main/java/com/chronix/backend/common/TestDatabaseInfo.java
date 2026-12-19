package com.chronix.backend.common;

import org.springframework.boot.actuate.info.Info;
import org.springframework.boot.actuate.info.InfoContributor;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.Map;

/** Only the dedicated test server exposes its actual database identity. */
@Component
@Profile("e2e")
public class TestDatabaseInfo implements InfoContributor {
    private final JdbcTemplate jdbc;

    public TestDatabaseInfo(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void contribute(Info.Builder builder) {
        builder.withDetail("chronixTest", Map.of(
                "database", jdbc.queryForObject("select current_database()", String.class),
                "user", jdbc.queryForObject("select current_user", String.class)));
    }
}
