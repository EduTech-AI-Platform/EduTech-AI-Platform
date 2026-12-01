package fa.training.assessmentservice.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import fa.training.assessmentservice.base.crud.dto.OnCreate;
import fa.training.assessmentservice.base.crud.dto.OnUpdate;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

import fa.training.assessmentservice.enums.QuestionEnums.Difficulty;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.enums.QuestionEnums.QuizType;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Getter
@Setter
public class AssessmentBankDTO {
    @NotNull(groups = {OnCreate.class, OnUpdate.class})
    private UUID bankId;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private String bankName;

    @NotNull(groups = {OnCreate.class, OnUpdate.class})
    @Min(value = 1, groups = {OnCreate.class, OnUpdate.class})
    private Integer questionCount;

    @NotNull(groups = {OnCreate.class, OnUpdate.class})
    @Min(value = 0, groups = {OnCreate.class, OnUpdate.class})
    private Integer easyCount;

    @NotNull(groups = {OnCreate.class, OnUpdate.class})
    @Min(value = 0, groups = {OnCreate.class, OnUpdate.class})
    private Integer mediumCount;

    @NotNull(groups = {OnCreate.class, OnUpdate.class})
    @Min(value = 0, groups = {OnCreate.class, OnUpdate.class})
    private Integer hardCount;

    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private List<SelectedQuestion> questions = new ArrayList<>();

    public record SelectedQuestion(UUID id, Integer revisionNumber, QuestionType type,
                                   Difficulty difficulty, String content, QuizType quizType,
                                   BigDecimal points, Integer estimatedDurationSeconds,
                                   Integer minWords, Integer maxWords, UUID rubricId,
                                   List<SelectedOption> options) {
    }

    public record SelectedOption(UUID id, String content, int orderIndex) {
    }
}
