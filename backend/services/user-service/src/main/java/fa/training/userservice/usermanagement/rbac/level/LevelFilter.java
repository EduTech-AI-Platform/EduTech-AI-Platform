package fa.training.userservice.usermanagement.rbac.level;

import fa.training.userservice.base.crud.dto.BaseFilter;
import fa.training.userservice.base.crud.spec.FilterField;
import lombok.*;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class LevelFilter extends BaseFilter {
    @FilterField(entityField = "code") String code;
    @FilterField(entityField = "name") String name;
    @FilterField(entityField = "type") String type;
}
