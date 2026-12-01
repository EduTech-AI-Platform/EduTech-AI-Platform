package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.base.crud.dto.BaseFilter;
import fa.training.assessmentservice.base.crud.spec.FilterField;
import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

@Getter
@Setter
public class AssessmentFilter extends BaseFilter {
    @FilterField
    private Long tenantId;
}
