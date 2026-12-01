package fa.training.assessmentservice.db;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class QuestionBankTitleMigrationTest {
    private static final String SCRIPT = "db/manual-migrations/question_bank_title.sql";

    @Test
    void theScriptFillsTheNormalizedTitleOfExistingBanksAndMakesItUnique() throws IOException {
        try (EmbeddedPostgres postgres = EmbeddedPostgres.builder().start()) {
            JdbcTemplate jdbc = baseline(postgres);
            insertBank(jdbc, "  Java   Core  ");
            insertBank(jdbc, "Python");

            run(jdbc, SCRIPT);

            assertEquals(List.of("java core", "python"), jdbc.queryForList(
                    "select normalized_name from question_banks order by normalized_name", String.class));
            assertEquals(0, jdbc.queryForObject("select count(*) from question_banks where is_shared", Integer.class));
            assertThrows(DataIntegrityViolationException.class, () -> insertNormalizedBank(jdbc, "Another", "python"));
            assertThrows(DataIntegrityViolationException.class, () -> insertNormalizedBank(jdbc, "No title", null));
        }
    }

    @Test
    void theScriptStopsWhenTwoBanksHaveTheSameTitleAfterNormalization() throws IOException {
        try (EmbeddedPostgres postgres = EmbeddedPostgres.builder().start()) {
            JdbcTemplate jdbc = baseline(postgres);
            insertBank(jdbc, "Java Core");
            insertBank(jdbc, "  JAVA   core ");

            Exception error = assertThrows(Exception.class, () -> run(jdbc, SCRIPT));

            assertEquals(true, String.valueOf(error.getMessage()).contains("same title"), error.getMessage());
        }
    }

    @Test
    void runningTheScriptTwiceChangesNothing() throws IOException {
        try (EmbeddedPostgres postgres = EmbeddedPostgres.builder().start()) {
            JdbcTemplate jdbc = baseline(postgres);
            insertBank(jdbc, "Java Core");

            run(jdbc, SCRIPT);
            run(jdbc, SCRIPT);

            assertEquals(List.of("java core"), jdbc.queryForList("select normalized_name from question_banks", String.class));
        }
    }

    private JdbcTemplate baseline(EmbeddedPostgres postgres) {
        Flyway.configure().dataSource(postgres.getPostgresDatabase()).load().migrate();
        return new JdbcTemplate(postgres.getPostgresDatabase());
    }

    private void run(JdbcTemplate jdbc, String script) throws IOException {
        jdbc.execute(new ClassPathResource(script).getContentAsString(StandardCharsets.UTF_8));
    }

    private void insertBank(JdbcTemplate jdbc, String name) {
        jdbc.update("insert into question_banks (id, is_active, created_at, updated_at, lock_version, name, status) "
                + "values (?, true, now(), now(), 0, ?, 'ACTIVE')", UUID.randomUUID(), name);
    }

    private void insertNormalizedBank(JdbcTemplate jdbc, String name, String normalized) {
        jdbc.update("insert into question_banks (id, is_active, created_at, updated_at, lock_version, name, normalized_name, status) "
                + "values (?, true, now(), now(), 0, ?, ?, 'ACTIVE')", UUID.randomUUID(), name, normalized);
    }
}
