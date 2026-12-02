package fa.training.courseservice.course_manager.utils;

import fa.training.courseservice.base.crud.dto.BaseFilter;
import fa.training.courseservice.base.crud.spec.FilterField;
import lombok.Builder;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Builder
public class TopicChapterFilter extends BaseFilter {
    @FilterField(entityField = "topic.id")
    Long topicId;

    @FilterField(entityField = "name")
    String name;
}
