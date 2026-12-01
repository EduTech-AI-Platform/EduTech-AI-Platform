package fa.training.assessmentservice.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import fa.training.assessmentservice.base.crud.dto.*;
import fa.training.assessmentservice.enums.QuestionEnums.*;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;
import java.math.BigDecimal;
import java.util.*;

@Getter
@Setter
public class QuestionDTO extends BaseDTO {
    @NotNull(groups = OnCreate.class)
    private UUID bankId;
    private QuestionType type;
    private QuizType quizType;
    private Difficulty difficulty;
    private String content;
    private String explanation;
    private String answer;
    private BigDecimal points;
    private Integer estimatedDurationSeconds;
    private Integer minWords;
    private Integer maxWords;
    private UUID rubricId;
    private List<QuestionOptionDTO> options;
    private EssayQuestionConfigDTO essayConfig;
    private CodingQuestionConfigDTO codingConfig;
    private Long expectedLockVersion;
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private QuestionStatus status;
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Integer revisionNumber;
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Long lockVersion;
    private String contentFormat;
}
