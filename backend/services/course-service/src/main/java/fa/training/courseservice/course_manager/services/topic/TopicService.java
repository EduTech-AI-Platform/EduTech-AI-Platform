package fa.training.courseservice.course_manager.services.topic;

import fa.training.courseservice.course_manager.dtos.requests.TopicOutlineReorderRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicChapterTreeResponse;

import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.TopicRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicImportResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicSummaryResponse;
import fa.training.courseservice.course_manager.enums.TopicStatus;
import fa.training.courseservice.course_manager.utils.TopicFilter;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

public interface TopicService extends BaseMultiCrudService<
        Long,
        TopicRequest,
        TopicSummaryResponse,
        TopicDetailResponse,
        TopicFilter> {

    List<TopicSummaryResponse> getTopicsByStatus(TopicStatus status);

    Page<TopicSummaryResponse> getTopicsByStatus(TopicStatus status, Pageable pageable);

    TopicDetailResponse changeStatus(Long id, TopicStatus status);

    TopicDetailResponse cloneTopic(Long sourceId, String newVersion);

    byte[] exportTopicSyllabus(Long topicId);

    TopicImportResponse importTopicSyllabus(MultipartFile file, boolean overwrite);

    List<TopicChapterTreeResponse> reorderOutline(
            Long topicId,
            TopicOutlineReorderRequest request
    );

    void resequenceTopicSessionNumbers(Long topicId);
}
