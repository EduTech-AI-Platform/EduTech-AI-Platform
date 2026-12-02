package fa.training.courseservice.course_manager.utils;

import fa.training.courseservice.base.crud.dto.BaseFilter;
import fa.training.courseservice.base.crud.spec.FilterField;
import lombok.*;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TopicAssessmentFilter extends BaseFilter {

    @FilterField(entityField = "topic.id")
    Long topicId;

    @FilterField(entityField = "assessmentType.id")
    Long assessmentTypeId;
}
