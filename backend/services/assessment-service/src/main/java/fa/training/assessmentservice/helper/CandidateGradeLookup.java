package fa.training.assessmentservice.helper;

import fa.training.assessmentservice.exception.GradingClientException;
import fa.training.assessmentservice.service.GradingClient;
import fa.training.exam.contract.grading.v1.GradeSummary;
import fa.training.exam.contract.grading.v1.ListAssessmentGradesRequest;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class CandidateGradeLookup {
    static final int ATTEMPTS_PER_CALL = 1000;

    private static final Logger log = LoggerFactory.getLogger(CandidateGradeLookup.class);

    private final GradingClient grading;

    public record Grades(boolean available, Map<UUID, GradeSummary> byAttempt) {
        public static final Grades NONE = new Grades(true, Map.of());
        public static final Grades UNAVAILABLE = new Grades(false, Map.of());
    }

    public Grades find(UUID assessmentId, Collection<UUID> attemptIds) {
        if (attemptIds.isEmpty()) {
            return Grades.NONE;
        }
        Map<UUID, GradeSummary> found = new HashMap<>();
        try {
            List<UUID> remaining = List.copyOf(attemptIds);
            for (int from = 0; from < remaining.size(); from += ATTEMPTS_PER_CALL) {
                List<UUID> chunk = remaining.subList(from, Math.min(from + ATTEMPTS_PER_CALL, remaining.size()));
                ListAssessmentGradesRequest request = ListAssessmentGradesRequest.newBuilder()
                        .setAssessmentId(assessmentId.toString())
                        .addAllAttemptIds(chunk.stream().map(UUID::toString).toList())
                        .build();
                for (GradeSummary grade : grading.listAssessmentGrades(request).getGradesList()) {
                    found.put(UUID.fromString(grade.getAttemptId()), grade);
                }
            }
        } catch (GradingClientException | IllegalArgumentException ex) {
            log.warn("Cannot read the grades of assessment {} ({})", assessmentId, ex.toString());
            return Grades.UNAVAILABLE;
        }
        return new Grades(true, found);
    }
}
