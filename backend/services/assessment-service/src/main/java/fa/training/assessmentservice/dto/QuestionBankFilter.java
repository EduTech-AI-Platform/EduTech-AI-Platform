package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.base.crud.dto.BaseFilter;
import fa.training.assessmentservice.base.crud.spec.FilterField;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.enums.QuestionBankStatus;
import lombok.Getter;
import lombok.Setter;

import java.util.UUID;
import java.util.Set;

@Getter
@Setter
public class QuestionBankFilter extends BaseFilter {
    @FilterField
    private QuestionBankStatus status;
    @FilterField
    private QuestionType questionType;
    private Set<QuestionType> questionTypes;
    private String libraryScope;
    private Boolean excludeCoding;
    @FilterField(entityField = "tags.id")
    private UUID tagId;
}
