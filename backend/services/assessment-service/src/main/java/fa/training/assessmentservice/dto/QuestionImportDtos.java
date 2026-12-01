package fa.training.assessmentservice.dto;

import java.util.*;

public final class QuestionImportDtos {
    private QuestionImportDtos() {}
    public record ImportResult(int importedCount, List<UUID> questionIds) {}
}
