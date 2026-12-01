package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.enums.QuestionEnums.EssaySubmissionMode;
import lombok.Getter;
import lombok.Setter;

import java.util.Set;

@Getter
@Setter
public class EssayQuestionConfigDTO {
    private Set<EssaySubmissionMode> allowedSubmissionModes;
    private Set<String> allowedFileExtensions;
    private Long maxFileSizeBytes;
}
