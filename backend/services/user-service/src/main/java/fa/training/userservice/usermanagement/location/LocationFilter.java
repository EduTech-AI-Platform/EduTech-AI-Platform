package fa.training.userservice.usermanagement.location;

import fa.training.userservice.base.crud.dto.BaseFilter;
import fa.training.userservice.base.crud.spec.FilterField;
import fa.training.userservice.base.crud.spec.FilterOperator;
import lombok.*;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LocationFilter extends BaseFilter {

    @FilterField(entityField = "locationCode", operator = FilterOperator.LIKE)
    String locationCode;

    @FilterField(entityField = "locationName", operator = FilterOperator.LIKE)
    String locationName;

    @FilterField(entityField = "address", operator = FilterOperator.LIKE)
    String address;
}
