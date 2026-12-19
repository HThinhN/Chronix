package com.chronix.backend.config;

import org.springframework.boot.flyway.autoconfigure.FlywayMigrationStrategy;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;

import javax.sql.DataSource;
import java.sql.SQLException;

@Configuration
public class DatabaseIsolation {
    @Bean
    ChronixEnvironment chronixEnvironment(Environment environment) {
        return ChronixEnvironment.resolve(environment);
    }

    @Bean
    FlywayMigrationStrategy isolatedMigration(ChronixEnvironment expected, DataSource applicationDataSource) {
        return flyway -> {
            // Check both connections before Flyway can modify any schema.
            verify(applicationDataSource, expected);
            verify(flyway.getConfiguration().getDataSource(), expected);
            flyway.migrate();
        };
    }

    static void verify(DataSource source, ChronixEnvironment expected) {
        try (var connection = source.getConnection();
             var statement = connection.createStatement();
             var result = statement.executeQuery("select current_database(), current_user")) {
            if (!result.next() || !expected.database.equals(result.getString(1))
                    || !expected.user.equals(result.getString(2))) {
                throw new IllegalStateException("Database identity mismatch for Chronix " + expected.profile
                        + ". Expected " + expected.database + " / " + expected.user + ". Migration refused.");
            }
        } catch (SQLException error) {
            throw new IllegalStateException("Unable to verify database identity for Chronix " + expected.profile, error);
        }
    }
}
