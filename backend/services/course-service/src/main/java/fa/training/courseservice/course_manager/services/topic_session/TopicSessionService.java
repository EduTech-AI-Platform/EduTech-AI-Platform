package fa.training.courseservice.course_manager.services.topic_session;

import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.TopicSessionRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicSessionDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicSessionSummaryResponse;
import fa.training.courseservice.course_manager.utils.TopicSessionFilter;

public interface TopicSessionService extends BaseMultiCrudService<
        Long,
        TopicSessionRequest,
        TopicSessionSummaryResponse,
        TopicSessionDetailResponse,
        TopicSessionFilter> {

    void resequenceTopicSessionNumbers(Long topicId);
}
