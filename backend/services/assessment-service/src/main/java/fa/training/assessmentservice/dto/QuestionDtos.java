package fa.training.assessmentservice.dto;

import java.util.*;

public final class QuestionDtos {
    private QuestionDtos() {}
    public record VersionCommand(Long expectedLockVersion) {}
    public record OptionsCommand(List<QuestionOptionDTO> options, Long expectedLockVersion) {}
    public record AnswersCommand(Set<UUID> correctOptionIds, Long expectedLockVersion) {}
    public record FieldError(String field, String code, String message) {}
}
