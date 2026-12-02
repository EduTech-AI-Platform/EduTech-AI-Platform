package fa.training.courseservice.course_manager.utils;

import fa.training.courseservice.base.crud.dto.BaseFilter;
import fa.training.courseservice.base.crud.spec.FilterField;
import fa.training.courseservice.course_manager.enums.TopicStatus;
import lombok.*;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TopicFilter extends BaseFilter {

    @FilterField(entityField = "code")
    String code;

    @FilterField(entityField = "version")
    String version;

    @FilterField(entityField = "status")
    TopicStatus status;

    @FilterField(entityField = "technicalGroup.id")
    Long technicalGroupId;
}
