package fa.training.assessmentservice.db;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;

import javax.sql.DataSource;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ManualMigrationsTest {

    private static final String TABLES = "('assessment_attempts', 'attempt_answers', 'attempt_answer_options')";

    @Test
    void upgradingAnExistingDatabaseGivesTheSameSchemaAsCreatingItFresh() throws IOException {
        try (EmbeddedPostgres fresh = EmbeddedPostgres.builder().start();
             EmbeddedPostgres upgraded = EmbeddedPostgres.builder().start()) {
            JdbcTemplate freshDb = baseline(fresh.getPostgresDatabase());
            run(freshDb, "db/manual-migrations/assessment_attempts.sql");

            JdbcTemplate oldDb = baseline(upgraded.getPostgresDatabase());
            run(oldDb, "db/legacy/assessment_attempts_before_owner.sql");
            UUID attemptId = insertUserAttempt(oldDb, 77L);
            run(oldDb, "db/manual-migrations/attempt_owner.sql");

            assertEquals(describe(freshDb), describe(oldDb));
            assertEquals(List.of("u:77"), oldDb.queryForList(
                    "select owner_key from assessment_attempts where id = ?", String.class, attemptId));
            assertEquals(77L, oldDb.queryForObject(
                    "select user_id from assessment_attempts where id = ?", Long.class, attemptId));
        }
    }

    private JdbcTemplate baseline(DataSource dataSource) {
        Flyway.configure().dataSource(dataSource).load().migrate();
        return new JdbcTemplate(dataSource);
    }

    private void run(JdbcTemplate jdbc, String script) throws IOException {
        jdbc.execute(new ClassPathResource(script).getContentAsString(StandardCharsets.UTF_8));
    }

    private UUID insertUserAttempt(JdbcTemplate jdbc, long userId) {
        UUID category = UUID.randomUUID();
        UUID assessment = UUID.randomUUID();
        UUID attempt = UUID.randomUUID();
        jdbc.update("insert into assessment_categories (id, is_active, created_at, updated_at, code, name) "
                + "values (?, true, now(), now(), 'c-legacy', 'Legacy')", category);
        jdbc.update("insert into assessments (id, is_active, created_at, updated_at, category_id, title, type, status, "
                        + "duration_minutes, max_attempts) values (?, true, now(), now(), ?, 'Legacy', 'QUIZ', 'PUBLISHED', 30, 1)",
                assessment, category);
        jdbc.update("insert into assessment_attempts (id, is_active, created_at, updated_at, lock_version, assessment_id, "
                        + "user_id, attempt_number, status, started_at, deadline_at) "
                        + "values (?, true, now(), now(), 0, ?, ?, 1, 'IN_PROGRESS', now(), now() + interval '30 minutes')",
                attempt, assessment, userId);
        return attempt;
    }

    private List<String> describe(JdbcTemplate jdbc) {
        List<String> description = new ArrayList<>();
        description.addAll(jdbc.queryForList("""
                select table_name || '.' || column_name || ' ' || data_type || ' null=' || is_nullable
                       || ' len=' || coalesce(character_maximum_length::text, '-')
                from information_schema.columns where table_name in %s order by 1
                """.formatted(TABLES), String.class));
        description.addAll(jdbc.queryForList("""
                select conrelid::regclass || ' ' || conname || ' ' || pg_get_constraintdef(oid)
                from pg_constraint where conrelid::regclass::text in %s order by 1
                """.formatted(TABLES), String.class));
        description.addAll(jdbc.queryForList("""
                select tablename || ' ' || indexname || ' ' || indexdef
                from pg_indexes where tablename in %s order by 1
                """.formatted(TABLES), String.class));
        return description;
    }
}
