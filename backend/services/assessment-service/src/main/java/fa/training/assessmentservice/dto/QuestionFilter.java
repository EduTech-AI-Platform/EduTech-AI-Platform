package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.enums.QuestionEnums.*;
import fa.training.assessmentservice.base.crud.dto.BaseFilter;
import fa.training.assessmentservice.base.crud.spec.FilterField;
import lombok.Getter;
import lombok.Setter;
import java.util.UUID;

@Getter
@Setter
public class QuestionFilter extends BaseFilter {
    @FilterField(entityField = "bank.id")
    private UUID bankId;
    @FilterField(entityField = "type")
    private QuestionType type;
    private QuizType quizType;
    @FilterField(entityField = "difficulty")
    private Difficulty difficulty;
    @FilterField(entityField = "status")
    private QuestionStatus status;
    private String search;
}

