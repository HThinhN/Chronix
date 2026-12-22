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
    @Autowired com.chronix.backend.account.Accounts accountService;
    @Autowired org.springframework.transaction.PlatformTransactionManager transactionManager;

    @Test
    void permanentlyDeletesOnlyTargetHistoryAndReleasesName() {
        long other = jdbc.queryForObject("insert into accounts(name,avatar,status) values ('Keep36','x','DEAD') returning id", Long.class);
        long otherArchive = jdbc.queryForObject("insert into archives(account_id,start_date,end_date) values (?,current_date,current_date) returning id", Long.class, other);
        long otherDay = jdbc.queryForObject("insert into study_dates(archive_id,study_date) values (?,current_date) returning id", Long.class, otherArchive);
        jdbc.update("insert into tickets(study_date_id,name,hours) values (?,'Keep',2)", otherDay);
        long id = register("Remove36").getId();
        LocalDate date = LocalDate.of(2026, 12, 1);
        var range = new PeriodRange(date, date.plusDays(6));
        archives.save(id, range);
        long archive = archives.get(id).getId();
        long day = entries.create(id, null, date).getId();
        long ticket = entries.save(id, day, null, "SQL", new BigDecimal("8.00")).getId();
        archives.complete(id);
        long week = weeks.create(id, range).getId();
        long weekDay = entries.create(id, week, date).getId();
        long weekTicket = entries.save(id, weekDay, null, "Java", new BigDecimal("2.00")).getId();
        closer.close(id, week);
        accountService.delete(id);
        assertFalse(ledger.statement(id).history().isEmpty());
        accountService.permanentlyDelete(id);
        entityManager.clear();
        assertTrue(accounts.findById(id).isEmpty());
        assertEquals(0L, jdbc.queryForObject("select count(*) from storage_transactions where account_id = ?", Long.class, id));
        assertEquals(0L, jdbc.queryForObject("select count(*) from archives where id = ?", Long.class, archive));
        assertEquals(0L, jdbc.queryForObject("select count(*) from challenge_weeks where id = ?", Long.class, week));
        assertEquals(0L, jdbc.queryForObject("select count(*) from study_dates where id in (?,?)", Long.class, day, weekDay));
        assertEquals(0L, jdbc.queryForObject("select count(*) from tickets where id in (?,?)", Long.class, ticket, weekTicket));
        assertEquals(1L, jdbc.queryForObject("select count(*) from tickets where study_date_id = ?", Long.class, otherDay));
        assertTrue(accounts.findById(other).isPresent());
        assertTrue(reports.ranking().stream().noneMatch(row -> row.id() == id));
        assertThrows(org.springframework.web.server.ResponseStatusException.class, () -> accountService.get(id));
        var replacement = accountService.register(" remove36 ", "default");
        assertNotEquals(id, replacement.getId());
        assertEquals(0, reports.report(replacement.getId()).tickets());
    }

    @Test
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.NOT_SUPPORTED)
    void rollsBackFailedPermanentDeletionAndSupportsEmptyProfile() {
        var tx = new org.springframework.transaction.support.TransactionTemplate(transactionManager);
        String name = "RB36-" + java.util.UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        long id = tx.execute(status -> {
            long profile = accountService.register(name, "default").getId();
            var date = LocalDate.of(2026, 12, 1);
            archives.save(profile, new PeriodRange(date, date));
            long day = entries.create(profile, null, date).getId();
            entries.save(profile, day, null, "Rollback", BigDecimal.ONE);
            archives.complete(profile);
            accountService.delete(profile);
            return profile;
        });
        try {
            // Force a real database failure at the final account DELETE, after child deletes.
            assertThrows(DataIntegrityViolationException.class, () -> tx.executeWithoutResult(status -> {
                jdbc.execute("create table techr36_rollback_guard (account_id bigint references accounts(id))");
                jdbc.update("insert into techr36_rollback_guard values (?)", id);
                accountService.permanentlyDelete(id);
            }));
            assertEquals("DELETED", accountService.get(id).getStatus());
            assertEquals(1L, jdbc.queryForObject("select count(*) from storage_transactions where account_id = ?", Long.class, id));
            assertEquals(1L, jdbc.queryForObject("select count(*) from tickets t join study_dates d on t.study_date_id=d.id join archives a on d.archive_id=a.id where a.account_id=?", Long.class, id));
        } finally {
            accountService.permanentlyDelete(id);
        }
        long empty = accountService.register(name, "default").getId();
        accountService.delete(empty);
        accountService.permanentlyDelete(empty);
        assertTrue(accounts.findById(empty).isEmpty());
    }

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

    @Test
    void postgresRejectsSixteenCharacters() {
        jdbc.update("insert into accounts(name,avatar,status) values ('123456789012345','x','DEAD')");
        assertThrows(DataIntegrityViolationException.class, () ->
                jdbc.update("insert into accounts(name,avatar,status) values ('1234567890123456','x','DEAD')"));
    }

    @Autowired com.chronix.backend.account.Avatars avatars;

    @Test
    void avatarPersistsReplacesAndRemovesWithoutChangingOriginal() throws Exception {
        long id = register("Portal49").getId();
        byte[] first = AvatarApiTests.gif(2, 10);
        byte[] second = AvatarApiTests.gif(3, 20);
        assertEquals(0L, jdbc.queryForObject("select count(*) from account_avatars where account_id=?", Long.class, id));
        avatars.put(id, AvatarApiTests.file(first, "image/gif"));
        assertArrayEquals(first, avatars.get(id).data());
        avatars.put(id, AvatarApiTests.file(second, "image/gif"));
        assertArrayEquals(second, avatars.get(id).data());
        assertEquals(1L, jdbc.queryForObject("select count(*) from account_avatars where account_id=?", Long.class, id));
        assertEquals("default", accountService.get(id).getAvatar());
        avatars.remove(id);
        avatars.remove(id);
        assertEquals(0L, jdbc.queryForObject("select count(*) from account_avatars where account_id=?", Long.class, id));
    }
    @Test
    void v4AndV5PreserveExistingProfilesAndStudyHistory() throws Exception {
        String schema = "techr49_" + java.util.UUID.randomUUID().toString().replace("-", "");
        jdbc.execute("create schema " + schema);
        jdbc.execute("set local search_path to " + schema);
        for (String migration : new String[]{"V1__create_chronix.sql", "V2__improve_account_name_validation.sql",
                "V3__limit_account_name_length.sql"}) {
            jdbc.execute(new org.springframework.core.io.ClassPathResource("db/migration/" + migration)
                    .getContentAsString(java.nio.charset.StandardCharsets.UTF_8));
        }
        jdbc.execute("""
                insert into accounts(name,avatar,status,deleted_on) values
                    ('KeepActive','original','ACTIVE',null),
                    ('KeepDead','original-dead','DEAD',null),
                    ('KeepDeleted','original-deleted','DELETED',current_date);
                insert into archives(account_id,start_date,end_date) select id,current_date,current_date from accounts;
                insert into challenge_weeks(account_id,week_number,start_date,end_date,closed)
                    select id,1,current_date,current_date,true from accounts;
                insert into study_dates(archive_id,study_date) select id,current_date from archives;
                insert into tickets(study_date_id,name,hours) select id,'SQL',1 from study_dates;
                insert into storage_transactions(account_id,archive_id,kind,amount)
                    select account_id,id,'ARCHIVE_CREDIT',1 from archives;
                """);
        var tables = java.util.List.of("accounts", "archives", "challenge_weeks", "study_dates", "tickets", "storage_transactions");
        var before = new java.util.HashMap<String, java.util.List<java.util.Map<String,Object>>>();
        for (String table : tables) before.put(table, jdbc.queryForList("select * from " + table + " order by id"));
        jdbc.execute(new org.springframework.core.io.ClassPathResource("db/migration/V4__create_account_avatars.sql")
                .getContentAsString(java.nio.charset.StandardCharsets.UTF_8));
        for (String table : tables) assertEquals(before.get(table), jdbc.queryForList("select * from " + table + " order by id"));
        assertEquals(0L, jdbc.queryForObject("select count(*) from account_avatars", Long.class));
        long id = jdbc.queryForObject("select id from accounts where name='KeepActive'", Long.class);
        byte[] existing = AvatarApiTests.gif(2, 10);
        jdbc.update("insert into account_avatars(account_id,content_type,image_data) values (?, 'image/gif', ?)", id, existing);
        jdbc.execute(new org.springframework.core.io.ClassPathResource("db/migration/V5__increase_portal_avatar_size.sql")
                .getContentAsString(java.nio.charset.StandardCharsets.UTF_8));
        assertArrayEquals(existing, jdbc.queryForObject("select image_data from account_avatars where account_id=?", byte[].class, id));
        for (String table : tables) assertEquals(before.get(table), jdbc.queryForList("select * from " + table + " order by id"));
    }

    @Test
    void avatarSchemaEnforcesSizeAndCascadesOnAccountRemoval() {
        long id = register("Avatar49").getId();
        jdbc.update("insert into account_avatars(account_id,content_type,image_data) values (?, 'image/gif', ?)",
                id, new byte[]{1});
        accountService.delete(id);
        entityManager.flush();
        assertEquals(1L, jdbc.queryForObject("select count(*) from account_avatars where account_id=?", Long.class, id));
        accountService.permanentlyDelete(id);
        assertEquals(0L, jdbc.queryForObject("select count(*) from account_avatars where account_id=?", Long.class, id));
        long next = register("Next49").getId();
        byte[] boundary = new byte[10485760];
        jdbc.update("insert into account_avatars(account_id,content_type,image_data) values (?, 'image/gif', ?)", next, boundary);
        assertEquals(10485760, jdbc.queryForObject("select octet_length(image_data) from account_avatars where account_id=?", Integer.class, next));
        assertThrows(DataIntegrityViolationException.class, () ->
                jdbc.update("update account_avatars set image_data=? where account_id=?", new byte[10485761], next));
    }
    @Test
    void v3RemovesOnlyLongNamesAndTheirDependencies() throws Exception {
        // Separate schema inside the test transaction, never change existing test fixtures.
        String schema = "techr41_" + java.util.UUID.randomUUID().toString().replace("-", "");
        jdbc.execute("create schema " + schema);
        jdbc.execute("set local search_path to " + schema);
        for (String migration : new String[]{"V1__create_chronix.sql", "V2__improve_account_name_validation.sql"}) {
            jdbc.execute(new org.springframework.core.io.ClassPathResource("db/migration/" + migration)
                    .getContentAsString(java.nio.charset.StandardCharsets.UTF_8));
        }
        jdbc.execute("""
                insert into accounts(name,avatar,status,deleted_on) values
                  ('123456789012345','x','DEAD',null),
                  ('Short','x','DELETED',current_date),
                  ('1234567890123456','x','ACTIVE',null),
                  ('LongDeadProfile01','x','DEAD',null),
                  ('LongDeletedProfile01','x','DELETED',current_date);
                insert into archives(account_id,start_date,end_date) select id,current_date,current_date from accounts;
                insert into challenge_weeks(account_id,week_number,start_date,end_date,closed)
                  select id,1,current_date,current_date,true from accounts;
                insert into study_dates(archive_id,study_date) select id,current_date from archives;
                insert into study_dates(week_id,study_date) select id,current_date from challenge_weeks;
                insert into tickets(study_date_id,name,hours) select id,'SQL',1 from study_dates;
                insert into storage_transactions(account_id,archive_id,kind,amount)
                  select account_id,id,'ARCHIVE_CREDIT',1 from archives;
                insert into storage_transactions(account_id,week_id,kind,amount)
                  select account_id,id,'WEEKLY_FEE',-10 from challenge_weeks;
                """);
        jdbc.execute(new org.springframework.core.io.ClassPathResource("db/migration/V3__limit_account_name_length.sql")
                .getContentAsString(java.nio.charset.StandardCharsets.UTF_8));
        assertEquals(java.util.List.of("123456789012345", "Short"),
                jdbc.queryForList("select name from accounts order by name", String.class));
        for (String table : new String[]{"archives", "challenge_weeks"}) {
            assertEquals(2L, jdbc.queryForObject("select count(*) from " + table, Long.class));
        }
        for (String table : new String[]{"study_dates", "tickets", "storage_transactions"}) {
            assertEquals(4L, jdbc.queryForObject("select count(*) from " + table, Long.class));
        }
        assertThrows(DataIntegrityViolationException.class, () ->
                jdbc.update("update accounts set name = 'NewNameTooLong123' where name = 'Short'"));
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
