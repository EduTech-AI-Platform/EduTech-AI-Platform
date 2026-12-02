package fa.training.courseservice.course_manager.services.outline_ai;

import fa.training.courseservice.course_manager.dtos.requests.TopicOutlineApplyRequest;
import fa.training.courseservice.course_manager.dtos.requests.TopicOutlinePreviewRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicOutlineApplyResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicOutlinePreviewResponse;

public interface TopicOutlineAiService {

    TopicOutlinePreviewResponse previewOutline(Long topicId, TopicOutlinePreviewRequest request);

    TopicOutlineApplyResponse applyOutline(Long topicId, TopicOutlineApplyRequest request);
}

