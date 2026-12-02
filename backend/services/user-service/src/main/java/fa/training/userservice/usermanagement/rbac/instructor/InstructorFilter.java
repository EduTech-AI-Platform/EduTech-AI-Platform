package fa.training.userservice.usermanagement.rbac.instructor;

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
public class InstructorFilter extends BaseFilter {

    @FilterField(entityField = "user.id")
    Long userId;

    @FilterField(entityField = "instructorCode")
    String instructorCode;

    @FilterField(entityField = "specialization")
    String specialization;

    @FilterField(entityField = "degree")
    String degree;

    @FilterField(entityField = "contractType")
    String contractType;
}
