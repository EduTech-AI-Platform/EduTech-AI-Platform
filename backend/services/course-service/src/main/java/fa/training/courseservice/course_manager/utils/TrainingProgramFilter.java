package fa.training.courseservice.course_manager.utils;

import fa.training.courseservice.base.crud.dto.BaseFilter;
import fa.training.courseservice.base.crud.spec.FilterField;
import fa.training.courseservice.course_manager.enums.ProgramStatus;
import lombok.*;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TrainingProgramFilter extends BaseFilter {

    @FilterField(entityField = "code")
    String code;

    @FilterField(entityField = "status")
    ProgramStatus status;

    @FilterField(entityField = "technicalGroup.id")
    Long technicalGroupId;

    @FilterField(entityField = "academyBrand.id")
    Long academyBrandId;
}
