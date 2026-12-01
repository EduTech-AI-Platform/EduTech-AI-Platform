package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.dto.response.PolicyVersionResponse;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class PolicyDetail {

    ExamPolicyDTO policy;

    List<PolicyVersionResponse> versions = new ArrayList<>();
}
