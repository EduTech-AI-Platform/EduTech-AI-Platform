package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.base.crud.dto.BaseFilter;
import fa.training.assessmentservice.base.crud.spec.FilterField;
import fa.training.assessmentservice.enums.QuestionEnums.CatalogStatus;
import lombok.Getter;
import lombok.Setter;
import java.util.UUID;

@Getter
@Setter
public class TagFilter extends BaseFilter {
    @FilterField(entityField = "group.id")
    private UUID groupId;
    private CatalogStatus status;
}
