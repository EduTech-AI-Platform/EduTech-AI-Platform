package fa.training.courseservice.course_manager.utils;

import fa.training.courseservice.base.crud.dto.BaseFilter;
import fa.training.courseservice.base.crud.spec.FilterField;
import lombok.*;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TopicActivityFilter extends BaseFilter {

    @FilterField(entityField = "session.id")
    Long sessionId;

    @FilterField(entityField = "deliveryType.id")
    Long deliveryTypeId;

    @FilterField(entityField = "trainingFormat.id")
    Long trainingFormatId;
}
