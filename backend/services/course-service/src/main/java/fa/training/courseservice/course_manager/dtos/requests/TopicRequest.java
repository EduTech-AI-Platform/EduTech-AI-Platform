package fa.training.courseservice.course_manager.dtos.requests;

import fa.training.courseservice.base.crud.dto.BaseDTO;
import fa.training.courseservice.base.crud.dto.OnCreate;
import fa.training.courseservice.course_manager.enums.TopicStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TopicRequest extends BaseDTO {

    @NotBlank(groups = OnCreate.class, message = "Code is required")
    @Size(max = 50, message = "Code must not exceed 50 characters")
    String code;

    @NotBlank(groups = OnCreate.class, message = "Version is required")
    @Size(max = 20, message = "Version must not exceed 20 characters")
    String version;

    @NotBlank(groups = OnCreate.class, message = "Name is required")
    @Size(max = 255, message = "Name must not exceed 255 characters")
    String name;

    @NotNull(groups = OnCreate.class, message = "Technical group is required")
    Long technicalGroupId;

    TopicStatus status;

    Long sourceTopicId;

    String trainingAudience;
    String courseObjectives;
    String topicOutline;
    String textbook;
    String referenceMaterials;
    String technicalRequirements;

    BigDecimal passingScore;
    String passCriteriaNote;
    Integer maxRetakeCount;
    BigDecimal retakeScoreCap;

    String traineePrinciples;
    String trainerPrinciples;
    String trainingPrinciples;
    String markingPrinciples;
    String waiverCriteria;
    String otherPrinciples;

    List<TopicAssessmentRequest> assessmentSchemes;
}

