package fa.training.userservice.usermanagement.rbac.trainee;

import fa.training.userservice.base.crud.dto.BaseFilter;
import fa.training.userservice.base.crud.spec.FilterField;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class TraineeFilter extends BaseFilter {

    @FilterField(entityField = "user.id")
    Long userId;

    @FilterField(entityField = "traineeCode")
    String traineeCode;

    @FilterField(entityField = "currentClass")
    String currentClass;

    @FilterField(entityField = "major")
    String major;

    @FilterField(entityField = "academicStatus")
    AcademicStatus academicStatus;

    @FilterField(entityField = "university")
    String university;
}
