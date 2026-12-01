package fa.training.assessmentservice.dto.response;

import java.util.List;

public record AddCandidatesResponse(int added, int skipped, List<RowResult> rows) {

    public enum Outcome {
        ADDED,
        ALREADY_IN_GROUP
    }

    public record RowResult(int row, String email, Outcome outcome) {
    }
}
