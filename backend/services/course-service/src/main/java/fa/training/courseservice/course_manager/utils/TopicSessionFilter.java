package fa.training.courseservice.course_manager.utils;

import fa.training.courseservice.base.crud.dto.BaseFilter;
import fa.training.courseservice.base.crud.spec.FilterField;
import lombok.Builder;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Builder
public class TopicSessionFilter extends BaseFilter {
    @FilterField(entityField = "chapter.id")
    Long chapterId;

    @FilterField(entityField = "chapter.topic.id")
    Long topicId;

    @FilterField(entityField = "content")
    String content;
}
