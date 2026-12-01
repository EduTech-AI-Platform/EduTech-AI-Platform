package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.enums.QuestionEnums.CodingLanguage;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CodingLanguageConfigDTO {
    private CodingLanguage language;
    private String starterCode;
}
