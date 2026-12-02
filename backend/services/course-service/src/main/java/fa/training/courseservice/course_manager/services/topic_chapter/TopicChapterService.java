package fa.training.courseservice.course_manager.services.topic_chapter;

import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.TopicChapterRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicChapterDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicChapterSummaryResponse;
import fa.training.courseservice.course_manager.utils.TopicChapterFilter;

import fa.training.courseservice.course_manager.dtos.responses.TopicChapterTreeResponse;

import java.util.List;

public interface TopicChapterService extends BaseMultiCrudService<
        Long,
        TopicChapterRequest,
        TopicChapterSummaryResponse,
        TopicChapterDetailResponse,
        TopicChapterFilter> {

    List<TopicChapterTreeResponse> getTreeByTopicId(Long topicId);
}

