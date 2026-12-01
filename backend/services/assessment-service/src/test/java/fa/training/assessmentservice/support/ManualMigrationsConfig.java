package fa.training.assessmentservice.support;

import org.flywaydb.core.api.callback.BaseCallback;
import org.flywaydb.core.api.callback.Context;
import org.flywaydb.core.api.callback.Event;
import org.springframework.boot.flyway.autoconfigure.FlywayConfigurationCustomizer;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.core.io.ClassPathResource;

import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.List;

@TestConfiguration
public class ManualMigrationsConfig {
    @Bean
    FlywayConfigurationCustomizer manualTables() {
        return configuration -> configuration.callbacks(new CreateManualTables());
    }

    static class CreateManualTables extends BaseCallback {
        private record Script(String path, String appliedCheck) {
        }

        private static final List<Script> SCRIPTS = List.of(
                new Script("db/manual-migrations/assessment_attempts.sql",
                        "select to_regclass('public.assessment_attempts') is not null"),
                new Script("db/manual-migrations/attempt_grading_outbox.sql",
                        "select to_regclass('public.attempt_grading_outbox') is not null"),
                new Script("db/manual-migrations/question_bank_title.sql",
                        "select exists (select 1 from information_schema.columns "
                                + "where table_name = 'question_banks' and column_name = 'normalized_name')"),
                new Script("db/manual-migrations/V20261027__assessment_content_types.sql",
                        "select to_regclass('public.assessment_content_types') is not null"),
                new Script("db/manual-migrations/V20261028__question_bank_difficulty_and_title_constraint.sql",
                        "select not exists (select 1 from information_schema.columns "
                                + "where table_name = 'question_banks' and column_name = 'difficulty') "
                                + "and to_regclass('public.uq_question_banks_normalized_name') is null"),
                new Script("db/manual-migrations/candidate_groups.sql",
                        "select to_regclass('public.candidate_groups') is not null"),
                new Script("db/manual-migrations/candidate_group_members.sql",
                        "select to_regclass('public.candidate_group_members') is not null"),
                new Script("db/manual-migrations/candidate_group_member_invitations.sql",
                        "select exists (select 1 from information_schema.columns "
                                + "where table_name = 'candidate_group_members' and column_name = 'invitation_token_hash')"),
                new Script("db/manual-migrations/candidate_group_member_invitation_emails.sql",
                        "select exists (select 1 from information_schema.columns "
                                + "where table_name = 'candidate_group_members' and column_name = 'invitation_email_status')"),
                new Script("db/manual-migrations/candidate_group_owner_name.sql",
                        "select exists (select 1 from information_schema.columns "
                                + "where table_name = 'candidate_groups' and column_name = 'owner_name')"),
                new Script("db/manual-migrations/andidate_group_invite_link.sql",
                        "select exists (select 1 from information_schema.columns "
                                + "where table_name = 'candidate_groups' and column_name = 'access_token')"),
                new Script("db/manual-migrations/V20261029__coding_execution_limits.sql",
                        "select count(*) = 3 from information_schema.columns "
                                + "where table_schema = 'public' and table_name = 'coding_question_settings' "
                                + "and column_name in ('network_access_allowed', 'file_system_access_allowed', 'process_limit')"),
                new Script("db/manual-migrations/V20261029__exam_policy_version_integer.sql",
                        "select exists (select 1 from information_schema.columns "
                                + "where table_schema = 'public' and table_name = 'exam_policies' "
                                + "and column_name = 'version' and data_type = 'integer')"),
                new Script("db/manual-migrations/V20261029__question_legacy_activation_default.sql",
                        "select not exists (select 1 from information_schema.columns "
                                + "where table_schema = 'public' and table_name = 'bank_questions' "
                                + "and column_name = 'ever_activated' and column_default is distinct from 'false')"));

        @Override
        public boolean supports(Event event, Context context) {
            return event == Event.AFTER_MIGRATE;
        }

        @Override
        public boolean canHandleInTransaction(Event event, Context context) {
            return true;
        }

        @Override
        public void handle(Event event, Context context) {
            Connection connection = context.getConnection();
            try (Statement statement = connection.createStatement()) {
                for (Script script : SCRIPTS) {
                    if (!applied(statement, script.appliedCheck())) {
                        statement.execute(new ClassPathResource(script.path()).getContentAsString(StandardCharsets.UTF_8));
                    }
                }
            } catch (SQLException | java.io.IOException ex) {
                throw new IllegalStateException("Cannot apply the manual migrations", ex);
            }
        }

        private boolean applied(Statement statement, String check) throws SQLException {
            try (ResultSet result = statement.executeQuery(check)) {
                result.next();
                return result.getBoolean(1);
            }
        }
    }
}
