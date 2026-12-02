package fa.training.courseservice.course_manager.utils;

import fa.training.courseservice.base.crud.dto.BaseFilter;
import fa.training.courseservice.base.crud.spec.FilterField;
import fa.training.courseservice.course_manager.enums.EnrollmentStatus;
import lombok.Builder;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Builder
public class EnrollmentFilter extends BaseFilter {
    @FilterField(entityField = "trainingClass.id")
    Long trainingClassId;

    @FilterField(entityField = "trainee.id")
    Long traineeId;

    @FilterField(entityField = "status")
    EnrollmentStatus status;
}
