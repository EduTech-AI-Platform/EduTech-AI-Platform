package fa.training.courseservice.course_manager.utils;

import fa.training.courseservice.base.crud.dto.BaseFilter;
import fa.training.courseservice.base.crud.spec.FilterField;
import lombok.*;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SlotPatternFilter extends BaseFilter {

    @FilterField(entityField = "code")
    String code;

    @FilterField(entityField = "academyBrand.id")
    Long academyBrandId;

    @FilterField(entityField = "department.id")
    Long departmentId;
}
