package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.base.crud.dto.BaseDTO;
import fa.training.assessmentservice.dto.response.PolicyVersionResponse;
import fa.training.assessmentservice.enums.AssessmentStatus;
import fa.training.assessmentservice.enums.PolicyStatus;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class AssessmentPolicyDTO extends BaseDTO {

    UUID assessmentId;

    Integer assessmentVersionNumber;

    AssessmentStatus assessmentStatus;

    PolicyVersionResponse policyVersion;
    PolicyStatus policyStatus;
    Integer policyMetadataVersion;
}
