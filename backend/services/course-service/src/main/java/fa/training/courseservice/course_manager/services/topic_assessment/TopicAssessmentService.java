package fa.training.courseservice.course_manager.services.topic_assessment;

import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.TopicAssessmentRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicAssessmentDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicAssessmentSummaryResponse;
import fa.training.courseservice.course_manager.utils.TopicAssessmentFilter;

import java.math.BigDecimal;
import java.util.List;

public interface TopicAssessmentService extends BaseMultiCrudService<
        Long,
        TopicAssessmentRequest,
        TopicAssessmentSummaryResponse,
        TopicAssessmentDetailResponse,
        TopicAssessmentFilter> {

    List<TopicAssessmentSummaryResponse> getByTopicId(Long topicId);

    BigDecimal getTotalWeightPercentByTopicId(Long topicId);

    List<TopicAssessmentDetailResponse> saveAssessmentSchemeForTopic(Long topicId, List<TopicAssessmentRequest> components);
}

