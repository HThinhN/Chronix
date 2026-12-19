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
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.cors.CorsConfiguration;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.Statement;
import java.sql.ResultSet;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class EnvironmentApiTests {
    private CorsConfiguration corsFor(ChronixEnvironment environment) {
        class Registry extends CorsRegistry {
            CorsConfiguration api() {
                return getCorsConfigurations().get("/api/**");
            }
        }
        var registry = new Registry();
        new WebConfig(environment).addCorsMappings(registry);
        return registry.api();
    }

    @Test
    void allowsOnlyMatchingNamedFrontendOrigin() {
        var dev = corsFor(ChronixEnvironment.DEV);
        var prod = corsFor(ChronixEnvironment.PROD);
        String devOrigin = "http://chronix-dev.localhost:5173";
        String prodOrigin = "http://chronix.localhost:4173";
        assertEquals(devOrigin, dev.checkOrigin(devOrigin));
        assertEquals(prodOrigin, prod.checkOrigin(prodOrigin));
        assertNull(dev.checkOrigin(prodOrigin));
        assertNull(prod.checkOrigin(devOrigin));
        assertNull(dev.checkOrigin("http://chronix.localhost:5173"));
        assertNull(prod.checkOrigin("http://chronix-dev.localhost:4173"));
        assertNull(dev.checkOrigin("http://chronix-dev.localhost:4173"));
        assertNull(prod.checkOrigin("http://example.org:4173"));
        assertEquals("http://chronix-dev", dev.checkOrigin("http://chronix-dev"));
        assertEquals("http://chronix", prod.checkOrigin("http://chronix"));
        assertNull(dev.checkOrigin("http://chronix"));
        assertNull(prod.checkOrigin("http://chronix-dev"));
    }

    @Test
    void retainsLocalFallbacksAndTestIsolation() {
        for (var environment : ChronixEnvironment.values()) {
            var cors = corsFor(environment);
            for (String host : new String[]{"localhost", "127.0.0.1"}) {
                String origin = "http://" + host + ":" + environment.frontendPort;
                assertEquals(origin, cors.checkOrigin(origin));
            }
        }
        for (var environment : new ChronixEnvironment[]{ChronixEnvironment.TEST, ChronixEnvironment.E2E}) {
            var cors = corsFor(environment);
            assertNull(cors.checkOrigin("http://chronix-dev.localhost:5174"));
            assertNull(cors.checkOrigin("http://chronix.localhost:5174"));
            assertNull(cors.checkOrigin("http://chronix-dev"));
            assertNull(cors.checkOrigin("http://chronix"));
        }
    }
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
