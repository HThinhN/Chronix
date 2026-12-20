package com.chronix.backend.common;

import com.chronix.backend.config.ChronixEnvironment;
import org.springframework.boot.actuate.info.Info;
import org.springframework.boot.actuate.info.InfoContributor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.Map;

@Component
public class TestDatabaseInfo implements InfoContributor {
    private final JdbcTemplate jdbc;
    private final ChronixEnvironment environment;

    public TestDatabaseInfo(JdbcTemplate jdbc, ChronixEnvironment environment) {
        this.jdbc = jdbc;
        this.environment = environment;
    }

    @Override
    public void contribute(Info.Builder builder) {
        var identity = Map.of(
                "database", jdbc.queryForObject("select current_database()", String.class),
                "user", jdbc.queryForObject("select current_user", String.class));
        builder.withDetail("chronix", Map.of("environment", environment.profile,
                "database", identity.get("database"), "user", identity.get("user")));
        if (environment == ChronixEnvironment.E2E) {
            builder.withDetail("chronixTest", identity);
        }
    }
}
