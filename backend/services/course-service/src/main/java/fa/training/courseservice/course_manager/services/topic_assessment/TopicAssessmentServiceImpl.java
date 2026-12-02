package fa.training.courseservice.course_manager.services.topic_assessment;

import fa.training.courseservice.base.crud.CrudAction;
import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.base.BaseMultiCrudServiceImpl;
import fa.training.courseservice.course_manager.dtos.requests.TopicAssessmentRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicAssessmentDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicAssessmentSummaryResponse;
import fa.training.courseservice.course_manager.entites.AssessmentType;
import fa.training.courseservice.course_manager.entites.Topic;
import fa.training.courseservice.course_manager.entites.TopicAssessment;
import fa.training.courseservice.course_manager.enums.TopicStatus;
import fa.training.courseservice.course_manager.mapper.TopicAssessmentMapper;
import fa.training.courseservice.course_manager.repositories.AssessmentTypeRepository;
import fa.training.courseservice.course_manager.repositories.TopicAssessmentRepository;
import fa.training.courseservice.course_manager.repositories.TopicRepository;
import fa.training.courseservice.course_manager.utils.TopicAssessmentFilter;
import fa.training.courseservice.exception.BadRequestException;
import fa.training.courseservice.exception.ResourceNotFoundException;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TopicAssessmentServiceImpl
        extends BaseMultiCrudServiceImpl<
                TopicAssessment,
                Long,
                TopicAssessmentRequest,
                TopicAssessmentSummaryResponse,
                TopicAssessmentDetailResponse,
                TopicAssessmentFilter>
        implements TopicAssessmentService {

    TopicAssessmentMapper topicAssessmentMapper;
    TopicAssessmentRepository topicAssessmentRepository;
    TopicRepository topicRepository;
    AssessmentTypeRepository assessmentTypeRepository;
    TopicAssessmentValidator topicAssessmentValidator;

    @Override
    public List<TopicAssessmentSummaryResponse> getByTopicId(Long topicId) {
        checkPermission(CrudAction.READ);
        return topicAssessmentRepository.findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(topicId)
                .stream()
                .map(topicAssessmentMapper::toSummaryResponse)
                .toList();
    }

    @Override
    public BigDecimal getTotalWeightPercentByTopicId(Long topicId) {
        checkPermission(CrudAction.READ);
        return topicAssessmentRepository.sumWeightPercentByTopicId(topicId);
    }

    @Override
    public List<TopicAssessmentDetailResponse> saveAssessmentSchemeForTopic(Long topicId, List<TopicAssessmentRequest> components) {
        checkPermission(CrudAction.UPDATE);
        if (topicId == null) {
            throw new BadRequestException("Topic ID is required");
        }
        Topic topic = topicRepository.findById(topicId).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Topic not found with id: " + topicId));

        if (topic.getStatus() == TopicStatus.ACTIVE) {
            throw new BadRequestException("Cannot modify assessment scheme of an active topic version. Active topics cannot be modified.");
        }

        // Validate complete assessment scheme
        topicAssessmentValidator.validateAssessmentWeights(components);

        // Delete existing assessments for this topic
        List<TopicAssessment> existing = topicAssessmentRepository.findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(topicId);
        existing.forEach(item -> item.setIsActive(false));
        topicAssessmentRepository.saveAll(existing);
        topicAssessmentRepository.flush();

        // Save new components
        int order = 1;
        for (TopicAssessmentRequest req : components) {
            if (req.getAssessmentTypeId() == null) {
                throw new BadRequestException("Assessment type ID is required");
            }
            AssessmentType type = assessmentTypeRepository.findById(req.getAssessmentTypeId()).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                    .orElseThrow(() -> new BadRequestException("Assessment type not found with id: " + req.getAssessmentTypeId()));

            TopicAssessment entity = TopicAssessment.builder()
                    .topic(topic)
                    .assessmentType(type)
                    .quantity(req.getQuantity() != null ? req.getQuantity() : 1)
                    .weightPercent(req.getWeightPercent())
                    .orderNo(req.getOrderNo() != null ? req.getOrderNo() : order)
                    .note(req.getNote())
                    .isActive(true)
                    .build();

            topicAssessmentRepository.save(resolveCreateEntity(entity));
            order++;
        }

        return topicAssessmentRepository.findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(topicId)
                .stream()
                .map(topicAssessmentMapper::toDetailResponse)
                .toList();
    }

    @Override
    protected BaseCrudRepository<TopicAssessment, Long> getRepository() {
        return topicAssessmentRepository;
    }

    @Override
    protected BaseMultiCrudMapper<TopicAssessment, TopicAssessmentRequest, TopicAssessmentSummaryResponse, TopicAssessmentDetailResponse> getMapper() {
        return topicAssessmentMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"note"};
    }

    @Override
    protected TopicAssessment resolveCreateEntity(TopicAssessment entity) {
        if (!Boolean.TRUE.equals(entity.getIsActive())) return entity;
        return topicAssessmentRepository.findByTopicIdAndAssessmentTypeId(
                entity.getTopic().getId(), entity.getAssessmentType().getId())
                .filter(existing -> Boolean.FALSE.equals(existing.getIsActive()))
                .map(existing -> {
                    existing.setQuantity(entity.getQuantity());
                    existing.setWeightPercent(entity.getWeightPercent());
                    existing.setOrderNo(entity.getOrderNo());
                    existing.setNote(entity.getNote());
                    existing.setIsActive(true);
                    return existing;
                }).orElse(entity);
    }

    @Override
    protected void beforeCreate(TopicAssessment entity, TopicAssessmentRequest request, ValidationContext ctx) {
        Topic topic = validateTopic(request.getTopicId(), ctx);
        if (topic != null) {
            if (topic.getStatus() == TopicStatus.ACTIVE) {
                ctx.add("topicId", "Cannot add assessment to an active topic version. Active topics cannot be modified.");
            }
            entity.setTopic(topic);
        }

        AssessmentType assessmentType = validateAssessmentType(request.getAssessmentTypeId(), ctx);
        if (assessmentType != null) {
            entity.setAssessmentType(assessmentType);
        }

        if (request.getTopicId() != null && request.getAssessmentTypeId() != null
                && topicAssessmentRepository.existsByTopicIdAndAssessmentTypeIdAndIsActiveTrue(request.getTopicId(), request.getAssessmentTypeId())) {
            ctx.add("assessmentTypeId", "Assessment type already exists in this topic");
        }

        if (request.getTopicId() != null && request.getOrderNo() != null
                && topicAssessmentRepository.existsByTopicIdAndOrderNoAndIsActiveTrue(request.getTopicId(), request.getOrderNo())) {
            ctx.add("orderNo", "Order number already exists in this topic");
        }

        topicAssessmentValidator.validateWeight(request.getWeightPercent());

        if (request.getQuantity() != null && request.getQuantity() < 1) {
            ctx.add("quantity", "Quantity must be at least 1");
        }

        if (request.getTopicId() != null && request.getWeightPercent() != null) {
            BigDecimal currentTotal = topicAssessmentRepository.sumWeightPercentByTopicId(request.getTopicId());
            BigDecimal newTotal = (currentTotal == null ? BigDecimal.ZERO : currentTotal).add(request.getWeightPercent());
            if (newTotal.compareTo(BigDecimal.valueOf(100)) > 0) {
                ctx.add("weightPercent", "Total assessment weight for this topic cannot exceed 100% (current: "
                        + (currentTotal == null ? "0" : currentTotal.stripTrailingZeros().toPlainString())
                        + "%, adding: " + request.getWeightPercent().stripTrailingZeros().toPlainString() + "%)");
            }
        }
    }

    @Override
    protected void beforeUpdate(TopicAssessment entity, TopicAssessmentRequest request, ValidationContext ctx) {
        Topic currentTopic = entity.getTopic();
        if (currentTopic != null && currentTopic.getStatus() == TopicStatus.ACTIVE) {
            ctx.add("topicId", "Cannot modify assessment of an active topic version. Active topics cannot be modified.");
            return;
        }

        Long topicId = request.getTopicId() != null
                ? request.getTopicId()
                : (entity.getTopic() != null ? entity.getTopic().getId() : null);

        if (request.getTopicId() != null) {
            Topic topic = validateTopic(request.getTopicId(), ctx);
            if (topic != null) {
                if (topic.getStatus() == TopicStatus.ACTIVE) {
                    ctx.add("topicId", "Cannot assign assessment to an active topic version. Active topics cannot be modified.");
                }
                entity.setTopic(topic);
            }
        }

        Long assessmentTypeId = request.getAssessmentTypeId() != null
                ? request.getAssessmentTypeId()
                : (entity.getAssessmentType() != null ? entity.getAssessmentType().getId() : null);

        if (request.getAssessmentTypeId() != null) {
            AssessmentType assessmentType = validateAssessmentType(request.getAssessmentTypeId(), ctx);
            if (assessmentType != null) {
                entity.setAssessmentType(assessmentType);
            }
        }

        if (topicId != null && assessmentTypeId != null
                && topicAssessmentRepository.existsByTopicIdAndAssessmentTypeIdAndIdNotAndIsActiveTrue(topicId, assessmentTypeId, entity.getId())) {
            ctx.add("assessmentTypeId", "Assessment type already exists in this topic");
        }

        if (topicId != null && request.getOrderNo() != null
                && topicAssessmentRepository.existsByTopicIdAndOrderNoAndIdNotAndIsActiveTrue(topicId, request.getOrderNo(), entity.getId())) {
            ctx.add("orderNo", "Order number already exists in this topic");
        }

        topicAssessmentValidator.validateWeight(request.getWeightPercent());

        if (request.getQuantity() != null && request.getQuantity() < 1) {
            ctx.add("quantity", "Quantity must be at least 1");
        }

        if (topicId != null && request.getWeightPercent() != null) {
            BigDecimal currentTotal = topicAssessmentRepository.sumWeightPercentByTopicId(topicId);
            BigDecimal currentItemWeight = entity.getWeightPercent() != null ? entity.getWeightPercent() : BigDecimal.ZERO;
            BigDecimal newTotal = (currentTotal == null ? BigDecimal.ZERO : currentTotal)
                    .subtract(currentItemWeight)
                    .add(request.getWeightPercent());
            if (newTotal.compareTo(BigDecimal.valueOf(100)) > 0) {
                ctx.add("weightPercent", "Total assessment weight for this topic cannot exceed 100% (resulting total: "
                        + newTotal.stripTrailingZeros().toPlainString() + "%)");
            }
        }
    }


    @Override
    protected void beforeDelete(TopicAssessment entity) {
        if (entity.getTopic() != null && entity.getTopic().getStatus() == TopicStatus.ACTIVE) {
            throw new BadRequestException("Cannot delete assessment of an active topic version. Active topics cannot be modified.");
        }
    }


    private Topic validateTopic(Long topicId, ValidationContext ctx) {
        if (topicId == null) {
            ctx.add("topicId", "Topic ID is required");
            return null;
        }
        return topicRepository.findById(topicId).filter(e -> Boolean.TRUE.equals(e.getIsActive())).orElseGet(() -> {
            ctx.add("topicId", "Topic not found with id: " + topicId);
            return null;
        });
    }

    private AssessmentType validateAssessmentType(Long assessmentTypeId, ValidationContext ctx) {
        if (assessmentTypeId == null) {
            ctx.add("assessmentTypeId", "Assessment type ID is required");
            return null;
        }
        return assessmentTypeRepository.findById(assessmentTypeId).filter(e -> Boolean.TRUE.equals(e.getIsActive())).orElseGet(() -> {
            ctx.add("assessmentTypeId", "Assessment type not found with id: " + assessmentTypeId);
            return null;
        });
    }
}

