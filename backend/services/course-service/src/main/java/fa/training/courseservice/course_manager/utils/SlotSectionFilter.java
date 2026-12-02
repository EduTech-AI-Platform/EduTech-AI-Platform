package fa.training.courseservice.course_manager.utils;

import fa.training.courseservice.base.crud.dto.BaseFilter;
import fa.training.courseservice.base.crud.spec.FilterField;
import lombok.*;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SlotSectionFilter extends BaseFilter {

    @FilterField(entityField = "slotPattern.id")
    Long slotPatternId;
}
