package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.enums.QuestionEnums.CodingTestCaseVisibility;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Getter
@Setter
public class CodingTestCaseDTO {
    private CodingTestCaseVisibility visibility;
    private String input;
    private String expectedOutput;
    private BigDecimal points;
    private Integer orderIndex;
}
