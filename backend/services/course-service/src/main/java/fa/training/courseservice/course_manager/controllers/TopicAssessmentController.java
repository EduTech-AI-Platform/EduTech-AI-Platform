package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.base.BaseMultiCrudDataIoController;
import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.TopicAssessmentRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicAssessmentDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicAssessmentSummaryResponse;
import fa.training.courseservice.course_manager.entites.TopicAssessment;
import fa.training.courseservice.course_manager.repositories.TopicAssessmentRepository;
import fa.training.courseservice.course_manager.services.topic_assessment.TopicAssessmentService;
import fa.training.courseservice.course_manager.utils.TopicAssessmentFilter;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/topic-assessments")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Topic Assessment", description = "APIs for managing topic assessments (assessment scheme)")
public class TopicAssessmentController
        extends BaseMultiCrudDataIoController<
                TopicAssessment,
                Long,
                TopicAssessmentRequest,
                TopicAssessmentSummaryResponse,
                TopicAssessmentDetailResponse,
                TopicAssessmentFilter> {

    TopicAssessmentService topicAssessmentService;
    TopicAssessmentRepository topicAssessmentRepository;

    @Override
    protected BaseCrudRepository<TopicAssessment, Long> getRepository() {
        return topicAssessmentRepository;
    }

    @Override
    protected Class<TopicAssessment> getEntityClass() {
        return TopicAssessment.class;
    }

    @Override
    protected BaseMultiCrudService<Long, TopicAssessmentRequest, TopicAssessmentSummaryResponse, TopicAssessmentDetailResponse, TopicAssessmentFilter> getService() {
        return topicAssessmentService;
    }

    @GetMapping("/by-topic/{topicId}")
    @Operation(summary = "Get list of assessments for a topic ordered by orderNo")
    public ResponseEntity<List<TopicAssessmentSummaryResponse>> getByTopicId(@PathVariable Long topicId) {
        return ResponseEntity.ok(topicAssessmentService.getByTopicId(topicId));
    }

    @GetMapping("/by-topic/{topicId}/total-weight")
    @Operation(summary = "Get total assessment weight percent for a topic")
    public ResponseEntity<BigDecimal> getTotalWeight(@PathVariable Long topicId) {
        return ResponseEntity.ok(topicAssessmentService.getTotalWeightPercentByTopicId(topicId));
    }

    @PutMapping("/by-topic/{topicId}")
    @Operation(summary = "Save or update complete assessment scheme for a topic (validates total weight = 100)")
    public ResponseEntity<List<TopicAssessmentDetailResponse>> saveAssessmentSchemeForTopic(
            @PathVariable Long topicId,
            @RequestBody List<TopicAssessmentRequest> components
    ) {
        return ResponseEntity.ok(topicAssessmentService.saveAssessmentSchemeForTopic(topicId, components));
    }
}

