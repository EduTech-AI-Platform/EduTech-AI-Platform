package fa.training.courseservice.course_manager.services.topic_activity;

import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.TopicActivityRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicActivityDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicActivitySummaryResponse;
import fa.training.courseservice.course_manager.utils.TopicActivityFilter;

public interface TopicActivityService extends BaseMultiCrudService<
        Long,
        TopicActivityRequest,
        TopicActivitySummaryResponse,
        TopicActivityDetailResponse,
        TopicActivityFilter> {
}
