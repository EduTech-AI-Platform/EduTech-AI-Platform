package fa.training.assessmentservice.dto;

import java.util.List;

public record AssessmentAvailabilityResponse(boolean available, List<String> warnings) {
    public AssessmentAvailabilityResponse {
        warnings = List.copyOf(warnings);
    }
}
