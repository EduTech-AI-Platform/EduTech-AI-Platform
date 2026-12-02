package fa.training.courseservice.course_manager.utils;

import fa.training.courseservice.base.crud.dto.BaseFilter;
import fa.training.courseservice.base.crud.spec.FilterField;
import fa.training.courseservice.course_manager.enums.ClassStatus;
import lombok.*;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TrainingClassFilter extends BaseFilter {

    @FilterField(entityField = "code")
    String code;

    @FilterField(entityField = "program.id")
    Long programId;

    @FilterField(entityField = "status")
    ClassStatus status;

    @FilterField(entityField = "academyBrand.id")
    Long academyBrandId;
}
