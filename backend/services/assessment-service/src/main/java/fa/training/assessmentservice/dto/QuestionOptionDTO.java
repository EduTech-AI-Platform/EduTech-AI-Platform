package fa.training.assessmentservice.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import fa.training.assessmentservice.base.crud.dto.BaseDTO;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class QuestionOptionDTO extends BaseDTO {
    private String content;
    private Boolean isCorrect;
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    private Integer orderIndex;
}
