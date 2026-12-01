package org.example.gradingservice;

import org.example.gradingservice.dto.GradeAttemptCommand;
import org.example.gradingservice.enums.GradedQuestionKind;
import org.springframework.boot.test.context.SpringBootTest;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:grading-autograde-test;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.grpc.server.port=0",
        "app.internal.token=test-internal-token",
        "app.api.title=Grading test",
        "app.api.description=Isolated test configuration",
        "app.api.version=test",
        "app.api.contact.name=Test",
        "app.api.contact.email=test@example.invalid",
        "eureka.client.enabled=false",
        "spring.cloud.discovery.enabled=false",
        "logging.level.org.springframework.boot.security.autoconfigure=ERROR"
})
public abstract class GradingIntegrationTest {
    public static final Instant SUBMITTED_AT = Instant.parse("2026-11-01T09:00:00Z");

    public static GradeAttemptCommand.Question question(GradedQuestionKind kind, String points,
                                                        Set<UUID> correct, Set<UUID> selected) {
        return new GradeAttemptCommand.Question(UUID.randomUUID(), kind, new BigDecimal(points), 3, correct, selected);
    }

    public static GradeAttemptCommand userAttempt(UUID attemptId, long userId, GradeAttemptCommand.Question... questions) {
        return new GradeAttemptCommand(attemptId, UUID.randomUUID(), userId, null, null, SUBMITTED_AT, List.of(questions));
    }
}
