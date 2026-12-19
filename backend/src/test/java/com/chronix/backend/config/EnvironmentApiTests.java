package com.chronix.backend.config;

import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.configuration.Configuration;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.handler.MappedInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.Statement;
import java.sql.ResultSet;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class EnvironmentApiTests {
    @Test
    void choosesExactlyOneProfile() {
        var env = new MockEnvironment();
        env.setDefaultProfiles("dev");
        assertEquals(ChronixEnvironment.DEV, ChronixEnvironment.resolve(env));
        env.setActiveProfiles("prod");
        assertEquals(ChronixEnvironment.PROD, ChronixEnvironment.resolve(env));
        env.setActiveProfiles("dev", "prod");
        assertThrows(IllegalStateException.class, () -> ChronixEnvironment.resolve(env));
    }

    private DataSource source(String database, String user) throws Exception {
        var source = mock(DataSource.class);
        var connection = mock(Connection.class);
        var statement = mock(Statement.class);
        var result = mock(ResultSet.class);
        when(source.getConnection()).thenReturn(connection);
        when(connection.createStatement()).thenReturn(statement);
        when(statement.executeQuery("select current_database(), current_user")).thenReturn(result);
        when(result.next()).thenReturn(true);
        when(result.getString(1)).thenReturn(database);
        when(result.getString(2)).thenReturn(user);
        return source;
    }

    @Test
    void rejectsWrongDatabaseBeforeMigration() throws Exception {
        var flyway = mock(Flyway.class);
        var config = mock(Configuration.class);
        when(flyway.getConfiguration()).thenReturn(config);
        var dev = source("chronix_dev", "chronix_dev_app");
        var wrong = source("chronix", "chronix_app");
        when(config.getDataSource()).thenReturn(wrong);
        var strategy = new DatabaseIsolation().isolatedMigration(ChronixEnvironment.DEV, dev);
        assertThrows(IllegalStateException.class, () -> strategy.migrate(flyway));
        verify(flyway, never()).migrate();
        when(config.getDataSource()).thenReturn(dev);
        strategy.migrate(flyway);
        verify(flyway).migrate();
    }

    @Test
    void rejectsWrongApplicationRole() throws Exception {
        var wrong = source("chronix_dev", "chronix_app");
        assertThrows(IllegalStateException.class, () -> DatabaseIsolation.verify(wrong, ChronixEnvironment.DEV));
    }

    @Test
    void rejectsMismatchedFrontendBeforeController() throws Exception {
        class Registry extends InterceptorRegistry {
            HandlerInterceptor registered() {
                return ((MappedInterceptor) getInterceptors().getFirst()).getInterceptor();
            }
        }
        var registry = new Registry();
        new WebConfig(ChronixEnvironment.DEV).addInterceptors(registry);
        var interceptor = registry.registered();
        var request = new MockHttpServletRequest("POST", "/api/accounts");
        var response = new MockHttpServletResponse();
        request.addHeader("X-Chronix-Environment", "prod");
        assertFalse(interceptor.preHandle(request, response, new Object()));
        assertEquals(409, response.getStatus());
        assertEquals("dev", response.getHeader("X-Chronix-Environment"));

        var matching = new MockHttpServletRequest("POST", "/api/accounts");
        matching.addHeader("X-Chronix-Environment", "dev");
        assertTrue(interceptor.preHandle(matching, new MockHttpServletResponse(), new Object()));
    }
}
