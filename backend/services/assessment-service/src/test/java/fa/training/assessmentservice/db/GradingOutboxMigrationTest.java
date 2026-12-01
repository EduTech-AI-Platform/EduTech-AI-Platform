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

class GradingOutboxMigrationTest {

    @Test
    void theScriptQueuesTheAttemptsThatWereSubmittedBeforeItRanAndOnlyThose() throws IOException {
        try (EmbeddedPostgres postgres = EmbeddedPostgres.builder().start()) {
            JdbcTemplate jdbc = databaseWithAttemptTables(postgres);
            UUID assessment = insertAssessment(jdbc);
            UUID submitted = insertAttempt(jdbc, assessment, 1L, true);
            insertAttempt(jdbc, assessment, 2L, false);

            run(jdbc, "db/manual-migrations/attempt_grading_outbox.sql");

            assertEquals(List.of(submitted), jdbc.queryForList(
                    "select attempt_id from attempt_grading_outbox where status = 'PENDING' and attempts = 0", UUID.class));
            assertEquals(1, jdbc.queryForObject("select count(*) from attempt_grading_outbox", Integer.class));
        }
    }

    @Test
    void theTableRefusesUnknownStatusesAndAttemptsThatDoNotExist() throws IOException {
        try (EmbeddedPostgres postgres = EmbeddedPostgres.builder().start()) {
            JdbcTemplate jdbc = databaseWithAttemptTables(postgres);
            UUID attempt = insertAttempt(jdbc, insertAssessment(jdbc), 1L, true);
            run(jdbc, "db/manual-migrations/attempt_grading_outbox.sql");
            String insert = "insert into attempt_grading_outbox (attempt_id, status, attempts, next_attempt_at, created_at, version) "
                    + "values (?, ?, 0, now(), now(), 0)";

            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(insert, UUID.randomUUID(), "PENDING"));
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(insert, attempt, "SENT"));
            jdbc.update("delete from attempt_grading_outbox");
            assertThrows(DataIntegrityViolationException.class, () -> jdbc.update(insert, attempt, "DONE"));
            assertEquals(1, jdbc.update(insert, attempt, "SENT"));
        }
    }

    private JdbcTemplate databaseWithAttemptTables(EmbeddedPostgres postgres) throws IOException {
        Flyway.configure().dataSource(postgres.getPostgresDatabase()).load().migrate();
        JdbcTemplate jdbc = new JdbcTemplate(postgres.getPostgresDatabase());
        run(jdbc, "db/manual-migrations/assessment_attempts.sql");
        return jdbc;
    }

    private void run(JdbcTemplate jdbc, String script) throws IOException {
        jdbc.execute(new ClassPathResource(script).getContentAsString(StandardCharsets.UTF_8));
    }

    private UUID insertAssessment(JdbcTemplate jdbc) {
        UUID category = UUID.randomUUID();
        UUID assessment = UUID.randomUUID();
        jdbc.update("insert into assessment_categories (id, is_active, created_at, updated_at, code, name) "
                + "values (?, true, now(), now(), 'c-outbox', 'Outbox')", category);
        jdbc.update("insert into assessments (id, is_active, created_at, updated_at, category_id, title, type, status, "
                        + "duration_minutes, max_attempts) values (?, true, now(), now(), ?, 'Outbox', 'QUIZ', 'PUBLISHED', 30, 3)",
                assessment, category);
        return assessment;
    }

    private UUID insertAttempt(JdbcTemplate jdbc, UUID assessment, long userId, boolean submitted) {
        UUID attempt = UUID.randomUUID();
        jdbc.update("insert into assessment_attempts (id, is_active, created_at, updated_at, lock_version, assessment_id, "
                        + "user_id, owner_key, attempt_number, status, started_at, deadline_at, submitted_at, submit_reason) "
                        + "values (?, true, now(), now(), 0, ?, ?, ?, 1, ?, now(), now() + interval '30 minutes', "
                        + (submitted ? "now(), 'USER'" : "null, null") + ")",
                attempt, assessment, userId, "u:" + userId, submitted ? "SUBMITTED" : "IN_PROGRESS");
        return attempt;
    }
}
