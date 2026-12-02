package fa.training.courseservice.course_manager.services.topic_activity;

import fa.training.courseservice.course_manager.enums.TopicStatus;
import java.util.Objects;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.base.BaseMultiCrudServiceImpl;
import fa.training.courseservice.course_manager.dtos.requests.TopicActivityRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicActivityDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicActivitySummaryResponse;
import fa.training.courseservice.course_manager.entites.DeliveryType;
import fa.training.courseservice.course_manager.entites.TopicActivity;
import fa.training.courseservice.course_manager.entites.TopicSession;
import fa.training.courseservice.course_manager.entites.TrainingFormat;
import fa.training.courseservice.course_manager.mapper.TopicActivityMapper;
import fa.training.courseservice.course_manager.repositories.DeliveryTypeRepository;
import fa.training.courseservice.course_manager.repositories.TopicActivityRepository;
import fa.training.courseservice.course_manager.repositories.TopicSessionRepository;
import fa.training.courseservice.course_manager.repositories.TrainingFormatRepository;
import fa.training.courseservice.course_manager.utils.TopicActivityFilter;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TopicActivityServiceImpl
        extends BaseMultiCrudServiceImpl<TopicActivity, Long, TopicActivityRequest, TopicActivitySummaryResponse, TopicActivityDetailResponse, TopicActivityFilter>
        implements TopicActivityService {

    TopicActivityMapper topicActivityMapper;
    TopicActivityRepository topicActivityRepository;
    TopicSessionRepository topicSessionRepository;
    DeliveryTypeRepository deliveryTypeRepository;
    TrainingFormatRepository trainingFormatRepository;

    @Override
    protected BaseCrudRepository<TopicActivity, Long> getRepository() {
        return topicActivityRepository;
    }

    @Override
    protected BaseMultiCrudMapper<TopicActivity, TopicActivityRequest, TopicActivitySummaryResponse, TopicActivityDetailResponse> getMapper() {
        return topicActivityMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"content", "learningObjectives", "materialsNote"};
    }

    @Override
    protected void beforeCreate(TopicActivity entity, TopicActivityRequest request, ValidationContext ctx) {
        TopicSession session = findSession(request.getSessionId(), ctx);
        DeliveryType deliveryType = findDeliveryType(request.getDeliveryTypeId(), ctx);
        TrainingFormat trainingFormat = findTrainingFormat(request.getTrainingFormatId(), ctx);

        if (session != null) {
            validateSessionTopic(session, ctx);
            if (request.getOrderNo() == null) {
                List<TopicActivity> activities = topicActivityRepository.findBySessionIdOrderByOrderNoAsc(session.getId());
                int maxOrderNo = activities.stream()
                        .map(TopicActivity::getOrderNo)
                        .filter(Objects::nonNull)
                        .max(Integer::compareTo)
                        .orElse(0);
                entity.setOrderNo(maxOrderNo + 1);
            } else {
                if (topicActivityRepository.existsBySessionIdAndOrderNoAndIsActiveTrue(session.getId(), request.getOrderNo())) {
                    ctx.add("orderNo", "Order number already exists in this session");
                }
                entity.setOrderNo(request.getOrderNo());
            }
        }

        if (ctx.hasErrors()) {
            return;
        }

        entity.setSession(session);
        entity.setDeliveryType(deliveryType);
        entity.setTrainingFormat(trainingFormat);
    }

    @Override
    protected void beforeUpdate(TopicActivity entity, TopicActivityRequest request, ValidationContext ctx) {
        TopicSession currentSession = entity.getSession();
        validateSessionTopic(currentSession, ctx);

        if (request.getSessionId() != null && currentSession != null && !request.getSessionId().equals(currentSession.getId())) {
            ctx.add("sessionId", "Cannot change session of an activity via update. Use reorder outline instead.");
        }

        if (request.getOrderNo() != null && entity.getOrderNo() != null && !request.getOrderNo().equals(entity.getOrderNo())) {
            ctx.add("orderNo", "Cannot change order number of an activity via update. Use reorder outline instead.");
        }

        DeliveryType deliveryType = entity.getDeliveryType();
        if (request.getDeliveryTypeId() != null
                && (deliveryType == null || !request.getDeliveryTypeId().equals(deliveryType.getId()))) {
            deliveryType = findDeliveryType(request.getDeliveryTypeId(), ctx);
        }

        TrainingFormat trainingFormat = entity.getTrainingFormat();
        if (request.getTrainingFormatId() != null
                && (trainingFormat == null || !request.getTrainingFormatId().equals(trainingFormat.getId()))) {
            trainingFormat = findTrainingFormat(request.getTrainingFormatId(), ctx);
        }

        if (ctx.hasErrors()) {
            return;
        }

        entity.setDeliveryType(deliveryType);
        entity.setTrainingFormat(trainingFormat);
    }

    @Override
    protected void beforeDelete(TopicActivity entity) {
        ValidationContext ctx = new ValidationContext();
        validateSessionTopic(entity.getSession(), ctx);
        ctx.throwIfErrors();
    }

    private TopicSession findSession(Long id, ValidationContext ctx) {
        if (id == null) {
            ctx.add("sessionId", "Session is required");
            return null;
        }

        TopicSession session = topicSessionRepository.findById(id).filter(e -> Boolean.TRUE.equals(e.getIsActive())).orElse(null);
        if (session == null) {
            ctx.add("sessionId", "Session not found with id: " + id);
        }
        return session;
    }

    private DeliveryType findDeliveryType(Long id, ValidationContext ctx) {
        if (id == null) {
            ctx.add("deliveryTypeId", "Delivery type is required");
            return null;
        }

        DeliveryType deliveryType = deliveryTypeRepository.findById(id).filter(e -> Boolean.TRUE.equals(e.getIsActive())).orElse(null);
        if (deliveryType == null) {
            ctx.add("deliveryTypeId", "Delivery type not found with id: " + id);
        } else if (!Boolean.TRUE.equals(deliveryType.getIsActive())) {
            ctx.add("deliveryTypeId", "Delivery type is inactive");
        }
        return deliveryType;
    }

    private TrainingFormat findTrainingFormat(Long id, ValidationContext ctx) {
        if (id == null) {
            ctx.add("trainingFormatId", "Training format is required");
            return null;
        }

        TrainingFormat trainingFormat = trainingFormatRepository.findById(id).filter(e -> Boolean.TRUE.equals(e.getIsActive())).orElse(null);
        if (trainingFormat == null) {
            ctx.add("trainingFormatId", "Training format not found with id: " + id);
        } else if (!Boolean.TRUE.equals(trainingFormat.getIsActive())) {
            ctx.add("trainingFormatId", "Training format is inactive");
        }
        return trainingFormat;
    }

    private void validateSessionTopic(TopicSession session, ValidationContext ctx) {
        if (session == null || session.getChapter() == null || session.getChapter().getTopic() == null) {
            ctx.add("sessionId", "Session must belong to a topic");
            return;
        }
        if (session.getChapter().getTopic().getStatus() != TopicStatus.DRAFT) {
            ctx.add("topic", "Only DRAFT topic can be modified");
        }
    }
}
