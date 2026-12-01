package fa.training.assessmentservice.dto;

import lombok.Getter;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
public class CodingQuestionConfigDTO {
    private String inputDescription;
    private String outputDescription;
    private String constraints;
    private Integer timeLimitMs;
    private Integer memoryLimitMb;
    private Boolean networkAccessAllowed = false;
    private Boolean fileSystemAccessAllowed = false;
    private Integer processLimit = 1;
    private List<CodingLanguageConfigDTO> languages;
    private List<CodingTestCaseDTO> testCases;
}
