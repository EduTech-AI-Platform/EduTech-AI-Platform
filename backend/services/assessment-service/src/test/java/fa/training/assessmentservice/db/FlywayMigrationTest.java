package fa.training.assessmentservice.db;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import javax.sql.DataSource;
import java.io.IOException;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
class FlywayMigrationTest extends PostgresIntegrationTest {

    @Autowired
    DataSource dataSource;

    @Test
    void freshDatabaseRunsTheBaselineAndHibernateValidatesTheAttemptTablesCreatedByTheScript() {
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);

        List<String> versions = jdbc.queryForList(
                "select version from flyway_schema_history where success order by installed_rank", String.class);

        assertEquals(List.of("1"), versions);
        assertEquals(3, jdbc.queryForObject("""
                select count(*) from information_schema.tables
                where table_name in ('assessment_attempts', 'attempt_answers', 'attempt_answer_options')
                """, Integer.class));
    }

    @Test
    void onlyOneAttemptCanBeInProgressPerOwnerAndAssessment() {
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);

        String definition = jdbc.queryForObject("""
                select indexdef from pg_indexes
                where tablename = 'assessment_attempts' and indexname = 'uk_attempt_in_progress'
                """, String.class);

        assertTrue(definition.contains("(assessment_id, owner_key)") && definition.contains("IN_PROGRESS"), definition);
    }

    @Test
    void databaseCreatedByHibernateIsBaselinedWithoutRunningTheBaselineAgain() throws IOException {
        try (EmbeddedPostgres legacy = EmbeddedPostgres.builder().start()) {
            Flyway.configure().dataSource(legacy.getPostgresDatabase()).load().migrate();
            JdbcTemplate jdbc = new JdbcTemplate(legacy.getPostgresDatabase());
            jdbc.execute("drop table flyway_schema_history");

            Flyway.configure()
                    .dataSource(legacy.getPostgresDatabase())
                    .baselineOnMigrate(true)
                    .baselineVersion("1")
                    .load()
                    .migrate();

            List<String> versions = jdbc.queryForList(
                    "select version from flyway_schema_history order by installed_rank", String.class);
            assertEquals(List.of("1"), versions);
        }
    }
}
