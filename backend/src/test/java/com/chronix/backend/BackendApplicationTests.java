package com.chronix.backend;

import com.chronix.backend.account.entity.Account;
import com.chronix.backend.account.repository.AccountRepository;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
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

import com.chronix.backend.archive.Archives;
import com.chronix.backend.challenge.CloseWeek;
import com.chronix.backend.challenge.Weeks;
import com.chronix.backend.common.PeriodRange;
import com.chronix.backend.statistics.Reports;
import com.chronix.backend.storage.Ledger;
import com.chronix.backend.study.Entries;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.password=${CHRONIX_TEST_PASSWORD}",
        "spring.flyway.password=${CHRONIX_TEST_PASSWORD}"
})
@ActiveProfiles("test")
@Transactional
class BackendApplicationTests {
    @Autowired AccountRepository accounts;
    @Autowired EntityManager entityManager;
    @Autowired JdbcTemplate jdbc;
    @LocalServerPort int port;
    @Autowired Archives archives;
    @Autowired Entries entries;
    @Autowired Weeks weeks;
    @Autowired Ledger ledger;
    @Autowired CloseWeek closer;
    @Autowired Reports reports;

    @Test
    void ledgerMatchesReportsAfterCorrectionsAndRepeatedClose() {
        long id = register("Flow37").getId();
        LocalDate date = LocalDate.of(2026, 12, 1);
        var range = new PeriodRange(date.plusDays(3), date.plusDays(1));
        archives.save(id, range);
        long day = entries.create(id, null, date).getId();
        entries.save(id, day, null, "SQL", new BigDecimal("8.00"));
        assertEquals(0, ledger.statement(id).balance().signum());
        archives.complete(id);
        archives.complete(id);
        long week = weeks.create(id, range).getId();
        long secondDay = entries.create(id, week, date).getId();
        long ticket = entries.save(id, secondDay, null, "SQL", new BigDecimal("2.00")).getId();
        assertEquals("ACTIVE", closer.close(id, week).status());
        assertFalse(closer.close(id, week).charged());
        assertEquals(0, ledger.statement(id).balance().signum());
        entries.save(id, secondDay, ticket, "SQL", new BigDecimal("1.50"));
        entityManager.flush();
        entityManager.clear();
        var report = reports.report(id);
        assertEquals(1, report.activeDays());
        assertEquals(2, report.tickets());
        assertEquals(new BigDecimal("9.50"), report.learned());
        assertEquals(new BigDecimal("-0.50"), report.balance());
        assertEquals(report.balance(), ledger.statement(id).balance());
        assertEquals("ACTIVE", accounts.findById(id).orElseThrow().getStatus());
        assertTrue(reports.ranking().stream().anyMatch(r -> r.id() == id && r.activeDays() == 1));
        entries.removeDay(id, secondDay);
        long next = weeks.create(id, range).getId();
        assertEquals("DEAD", closer.close(id, next).status());
        assertFalse(closer.close(id, next).charged());
        assertEquals(new BigDecimal("-12.00"), ledger.statement(id).balance());
        assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> entries.removeDay(id, day));
    }

    // Override even exported development connection settings before Flyway starts.
    @DynamicPropertySource
    static void isolate(DynamicPropertyRegistry properties) {
        String url = "jdbc:postgresql://localhost:5432/chronix_test";
        properties.add("spring.datasource.url", () -> url);
        properties.add("spring.flyway.url", () -> url);
        properties.add("spring.datasource.username", () -> "chronix_test_app");
        properties.add("spring.flyway.user", () -> "chronix_test_app");
    }

    @BeforeEach
    void verifyTestDatabase() {
        assertEquals("chronix_test", jdbc.queryForObject("select current_database()", String.class));
        assertEquals("chronix_test_app", jdbc.queryForObject("select current_user", String.class));
        assertEquals(0L, jdbc.queryForObject("select count(*) from accounts where status = 'ACTIVE'", Long.class));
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
