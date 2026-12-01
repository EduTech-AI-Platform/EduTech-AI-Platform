package fa.training.assessmentservice.dto.response;

import fa.training.assessmentservice.enums.PolicyVersionState;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class PolicyVersionResponse {

    UUID id;

    UUID policyId;

    int revisionNumber;

    PolicyVersionState state;

    long version;

    List<PolicyRuleResponse> rules = new ArrayList<>();
}
