package fa.training.courseservice.course_manager.services.topic_chapter;

import fa.training.courseservice.course_manager.enums.TopicStatus;
import fa.training.courseservice.course_manager.services.topic_session.TopicSessionService;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.base.BaseMultiCrudServiceImpl;
import fa.training.courseservice.course_manager.dtos.requests.TopicChapterRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicChapterDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicChapterSummaryResponse;
import fa.training.courseservice.course_manager.entites.Topic;
import fa.training.courseservice.course_manager.entites.TopicActivity;
import fa.training.courseservice.course_manager.entites.TopicChapter;
import fa.training.courseservice.course_manager.mapper.TopicChapterMapper;
import fa.training.courseservice.course_manager.repositories.TopicActivityRepository;
import fa.training.courseservice.course_manager.repositories.TopicChapterRepository;
import fa.training.courseservice.course_manager.repositories.TopicRepository;
import fa.training.courseservice.base.crud.CrudAction;
import fa.training.courseservice.course_manager.dtos.responses.TopicActivitySummaryResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicChapterTreeResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicSessionSummaryResponse;
import fa.training.courseservice.course_manager.entites.TopicSession;
import fa.training.courseservice.course_manager.mapper.TopicActivityMapper;
import fa.training.courseservice.course_manager.mapper.TopicSessionMapper;
import fa.training.courseservice.course_manager.repositories.TopicSessionRepository;
import fa.training.courseservice.course_manager.utils.TopicChapterFilter;

import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TopicChapterServiceImpl
        extends BaseMultiCrudServiceImpl<TopicChapter, Long, TopicChapterRequest, TopicChapterSummaryResponse, TopicChapterDetailResponse, TopicChapterFilter>
        implements TopicChapterService {

    TopicChapterMapper topicChapterMapper;
    TopicChapterRepository topicChapterRepository;
    TopicRepository topicRepository;
    TopicSessionRepository topicSessionRepository;
    TopicSessionMapper topicSessionMapper;
    TopicActivityRepository topicActivityRepository;
    TopicActivityMapper topicActivityMapper;
    TopicSessionService topicSessionService;

    @Override
    protected void beforeDelete(TopicChapter entity) {
        if (entity.getTopic() != null && entity.getTopic().getStatus() != TopicStatus.DRAFT) {
            ValidationContext ctx = new ValidationContext();
            ctx.add("topic", "Only DRAFT topic can be modified");
            ctx.throwIfErrors();
        }
        List<TopicSession> sessions = topicSessionRepository.findByChapterIdOrderBySessionNoAsc(entity.getId());
        if (sessions != null && !sessions.isEmpty()) {
            for (TopicSession session : sessions) {
                List<TopicActivity> activities = topicActivityRepository.findBySessionIdOrderByOrderNoAsc(session.getId());
                if (activities != null && !activities.isEmpty()) {
                    activities.forEach(item -> item.setIsActive(false));
                    topicActivityRepository.saveAll(activities);
                }
            }
            sessions.forEach(item -> item.setIsActive(false));
            topicSessionRepository.saveAll(sessions);
        }
    }

    @Override
    protected void afterDelete(TopicChapter entity) {
        if (entity.getTopic() != null) {
            topicSessionService.resequenceTopicSessionNumbers(entity.getTopic().getId());
        }
    }

    @Override
    public List<TopicChapterTreeResponse> getTreeByTopicId(Long topicId) {
        checkPermission(CrudAction.READ);
        List<TopicChapter> chapters = topicChapterRepository.findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(topicId);
        List<TopicSession> sessions = topicSessionRepository.findByChapter_Topic_IdOrderBySessionNoAsc(topicId);
        List<TopicActivity> activities = topicActivityRepository.findAllByTopicId(topicId);

        Map<Long, List<TopicActivitySummaryResponse>> activitiesBySession = activities.stream()
                .map(topicActivityMapper::toSummaryResponse)
                .collect(Collectors.groupingBy(TopicActivitySummaryResponse::getSessionId));

        Map<Long, List<TopicSessionSummaryResponse>> sessionsByChapterId = sessions.stream()
                .map(s -> {
                    TopicSessionSummaryResponse res = topicSessionMapper.toSummaryResponse(s);
                    res.setActivities(activitiesBySession.getOrDefault(s.getId(), Collections.emptyList()));
                    return res;
                })
                .collect(Collectors.groupingBy(TopicSessionSummaryResponse::getChapterId));

        return chapters.stream().map(ch -> TopicChapterTreeResponse.builder()
                .id(ch.getId())
                .topicId(ch.getTopic() != null ? ch.getTopic().getId() : null)
                .topicName(ch.getTopic() != null ? ch.getTopic().getName() : null)
                .orderNo(ch.getOrderNo())
                .name(ch.getName())
                .isActive(ch.getIsActive())
                .sessions(sessionsByChapterId.getOrDefault(ch.getId(), Collections.emptyList()))
                .build()
        ).toList();
    }

    @Override
    protected BaseCrudRepository<TopicChapter, Long> getRepository() {
        return topicChapterRepository;
    }

    @Override
    protected BaseMultiCrudMapper<TopicChapter, TopicChapterRequest, TopicChapterSummaryResponse, TopicChapterDetailResponse> getMapper() {
        return topicChapterMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"name"};
    }

    @Override
    protected void beforeCreate(TopicChapter entity, TopicChapterRequest request, ValidationContext ctx) {
        if (request.getTopicId() != null) {
            Topic topic = topicRepository.findById(request.getTopicId()).filter(e -> Boolean.TRUE.equals(e.getIsActive())).orElse(null);
            if (topic == null) {
                ctx.add("topicId", "Topic not found with id: " + request.getTopicId());
            } else {
                entity.setTopic(topic);
                if (topic.getStatus() != TopicStatus.DRAFT) {
                    ctx.add("topic", "Only DRAFT topic can be modified");
                }
            }
        }

        if (request.getTopicId() != null && request.getOrderNo() != null
                && topicChapterRepository.existsByTopicIdAndOrderNoAndIsActiveTrue(request.getTopicId(), request.getOrderNo())) {
            ctx.add("orderNo", "Chapter order number already exists in this topic");
        }

        if (request.getTopicId() != null && request.getName() != null
                && topicChapterRepository.existsByTopicIdAndNameAndIsActiveTrue(request.getTopicId(), request.getName())) {
            ctx.add("name", "Chapter name already exists in this topic");
        }
    }

    @Override
    protected void beforeUpdate(TopicChapter entity, TopicChapterRequest request, ValidationContext ctx) {
        Long topicId = request.getTopicId() != null
                ? request.getTopicId()
                : (entity.getTopic() != null ? entity.getTopic().getId() : null);

        Topic topic = entity.getTopic();
        if (request.getTopicId() != null) {
            topic = topicRepository.findById(request.getTopicId()).filter(e -> Boolean.TRUE.equals(e.getIsActive())).orElse(null);
            if (topic == null) {
                ctx.add("topicId", "Topic not found with id: " + request.getTopicId());
            } else {
                entity.setTopic(topic);
            }
        }

        if (topic != null && topic.getStatus() != TopicStatus.DRAFT) {
            ctx.add("topic", "Only DRAFT topic can be modified");
        }

        if (topicId != null && request.getOrderNo() != null
                && topicChapterRepository.existsByTopicIdAndOrderNoAndIdNotAndIsActiveTrue(topicId, request.getOrderNo(), entity.getId())) {
            ctx.add("orderNo", "Chapter order number already exists in this topic");
        }

        if (topicId != null && request.getName() != null
                && topicChapterRepository.existsByTopicIdAndNameAndIdNotAndIsActiveTrue(topicId, request.getName(), entity.getId())) {
            ctx.add("name", "Chapter name already exists in this topic");
        }
    }
}
