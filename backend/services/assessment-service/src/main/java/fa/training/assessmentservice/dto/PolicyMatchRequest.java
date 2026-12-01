package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.dto.request.PolicyRuleRequest;
import fa.training.assessmentservice.enums.PolicyOwnerScope;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

import java.util.List;
import java.util.UUID;

@Getter
@Setter
public class PolicyMatchRequest {
    @NotNull
    private Long tenantId;
    @NotNull
    private PolicyOwnerScope ownerScope;
    @NotNull
    private List<@NotNull @Valid PolicyRuleRequest> rules;
    private UUID excludedPolicyId;
}
