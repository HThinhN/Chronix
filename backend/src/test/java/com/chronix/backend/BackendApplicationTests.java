package com.chronix.backend;

import com.chronix.backend.account.entity.Account;
import com.chronix.backend.account.repository.AccountRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Transactional
class BackendApplicationTests {
    @Autowired AccountRepository accounts;
    @Autowired EntityManager entityManager;
    @Autowired JdbcTemplate jdbc;
    @LocalServerPort int port;

    // Override even exported development connection settings before Flyway starts.
    @DynamicPropertySource
    static void isolate(DynamicPropertyRegistry properties) {
        String url = "jdbc:postgresql://localhost:5432/chronix_test";
        properties.add("spring.datasource.url", () -> url);
        properties.add("spring.flyway.url", () -> url);
        properties.add("spring.datasource.username", () -> "chronix_test_app");
        properties.add("spring.flyway.user", () -> "chronix_test_app");
        properties.add("spring.datasource.password", () -> System.getenv("CHRONIX_TEST_PASSWORD"));
        properties.add("spring.flyway.password", () -> System.getenv("CHRONIX_TEST_PASSWORD"));
    }

    private Account register(String name) {
        Account account = new Account();
        account.setName(name);
        account.setAvatar("default");
        account.setStatus("ACTIVE");
        return accounts.saveAndFlush(account);
    }

    @Test
    void readsPersistedProfileAndRejectsAnotherActive() {
        assertEquals("chronix_test", jdbc.queryForObject("select current_database()", String.class));
        Long id = register("First").getId();
        entityManager.clear();
        assertEquals("First", accounts.findById(id).orElseThrow().getName());
        assertThrows(DataIntegrityViolationException.class, () -> register("Second"));
    }

    @Test
    void normalizesNamesWithoutChangingInternalSpaces() {
        Account account = new Account();
        assertThrows(IllegalArgumentException.class, () -> account.setName(null));
        account.setName("\t Thi\u0323nh  Nguyen\u00a0");
        assertEquals("Thịnh  Nguyen", account.getName());
    }

    @ParameterizedTest
    @ValueSource(strings = {"\t", " \r\n\t", "\u00a0", "\u3000\uFEFF"})
    void rejectsBlankNamesInJavaAndInPostgres(String name) {
        assertThrows(IllegalArgumentException.class, () -> new Account().setName(name));
        assertThrows(DataIntegrityViolationException.class, () ->
                jdbc.update("insert into accounts(name,avatar,status) values (?, 'x', 'DEAD')", name));
    }

    @ParameterizedTest
    @ValueSource(strings = {"\tcase34", "CASE34\r\n", "\u00a0Case34\uFEFF"})
    void reservesTrimmedNamesAcrossStates(String duplicate) {
        jdbc.update("insert into accounts(name,avatar,status) values ('Case34','x','DEAD')");
        assertThrows(org.springframework.dao.DuplicateKeyException.class, () ->
                jdbc.update("insert into accounts(name,avatar,status) values (?, 'x', 'ACTIVE')", duplicate));
    }

    @Test
    void chargesEachWeekOnlyOnce() {
        Long account = register("Fee").getId();
        Long week = jdbc.queryForObject("""
                insert into challenge_weeks(account_id, week_number, start_date, end_date, closed)
                values (?, 1, current_date, current_date, true) returning id
                """, Long.class, account);
        String fee = """
                insert into storage_transactions(account_id, week_id, kind, amount)
                values (?, ?, 'WEEKLY_FEE', -10)
                """;
        jdbc.update(fee, account, week);
        assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(fee, account, week));
    }

    @Test
    void servesDocumentation() throws Exception {
        try (var client = HttpClient.newBuilder().followRedirects(HttpClient.Redirect.NORMAL).build()) {
            for (String path : new String[]{"/swagger-ui.html", "/v3/api-docs"}) {
                var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).build();
                assertEquals(200, client.send(request, HttpResponse.BodyHandlers.discarding()).statusCode());
            }
        }
    }
}
