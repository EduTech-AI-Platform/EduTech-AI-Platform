package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.base.BaseMultiCrudDataIoController;
import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.TopicChapterRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicChapterDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicChapterSummaryResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicChapterTreeResponse;
import fa.training.courseservice.course_manager.entites.TopicChapter;
import fa.training.courseservice.course_manager.repositories.TopicChapterRepository;
import fa.training.courseservice.course_manager.services.topic_chapter.TopicChapterService;
import fa.training.courseservice.course_manager.utils.TopicChapterFilter;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/topic-chapter")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Topic Chapter", description = "APIs for managing topic chapters")
public class TopicChapterController
        extends BaseMultiCrudDataIoController<
                TopicChapter,
                Long,
                TopicChapterRequest,
                TopicChapterSummaryResponse,
                TopicChapterDetailResponse,
                TopicChapterFilter> {

    TopicChapterService topicChapterService;
    TopicChapterRepository topicChapterRepository;

    @Override
    protected BaseCrudRepository<TopicChapter, Long> getRepository() {
        return topicChapterRepository;
    }

    @Override
    protected Class<TopicChapter> getEntityClass() {
        return TopicChapter.class;
    }

    @Override
    protected BaseMultiCrudService<Long, TopicChapterRequest, TopicChapterSummaryResponse, TopicChapterDetailResponse, TopicChapterFilter> getService() {
        return topicChapterService;
    }

    @GetMapping("/tree/{topicId}")
    @Operation(summary = "Get Chapter -> Session outline tree for a Topic")
    public ResponseEntity<List<TopicChapterTreeResponse>> getTreeByTopicId(@PathVariable Long topicId) {
        return ResponseEntity.ok(topicChapterService.getTreeByTopicId(topicId));
    }
}
