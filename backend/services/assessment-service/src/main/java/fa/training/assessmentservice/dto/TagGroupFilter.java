package fa.training.assessmentservice.dto;

import fa.training.assessmentservice.base.crud.dto.BaseFilter;
import fa.training.assessmentservice.base.crud.spec.FilterField;
import fa.training.assessmentservice.enums.QuestionEnums.*;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class TagGroupFilter extends BaseFilter {
    @FilterField
    private CatalogStatus status;
    @FilterField
    private TagCategory category;
}
