package fa.training.courseservice.course_manager.services.topic_session;

import fa.training.courseservice.course_manager.enums.TopicStatus;
import java.util.ArrayList;
import java.util.Objects;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.base.BaseMultiCrudServiceImpl;
import fa.training.courseservice.course_manager.dtos.requests.TopicSessionRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicSessionDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicSessionSummaryResponse;
import fa.training.courseservice.course_manager.entites.TopicActivity;
import fa.training.courseservice.course_manager.entites.TopicChapter;
import fa.training.courseservice.course_manager.entites.TopicSession;
import fa.training.courseservice.course_manager.mapper.TopicSessionMapper;
import fa.training.courseservice.course_manager.repositories.TopicActivityRepository;
import fa.training.courseservice.course_manager.repositories.TopicChapterRepository;
import fa.training.courseservice.course_manager.repositories.TopicSessionRepository;
import fa.training.courseservice.course_manager.utils.TopicSessionFilter;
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
public class TopicSessionServiceImpl
        extends BaseMultiCrudServiceImpl<TopicSession, Long, TopicSessionRequest, TopicSessionSummaryResponse, TopicSessionDetailResponse, TopicSessionFilter>
        implements TopicSessionService {

    TopicSessionMapper topicSessionMapper;
    TopicSessionRepository topicSessionRepository;
    TopicChapterRepository topicChapterRepository;
    TopicActivityRepository topicActivityRepository;

    @Override
    protected void beforeDelete(TopicSession entity) {
        if (entity.getChapter() != null && entity.getChapter().getTopic() != null) {
            if (entity.getChapter().getTopic().getStatus() != TopicStatus.DRAFT) {
                ValidationContext ctx = new ValidationContext();
                ctx.add("topic", "Only DRAFT topic can be modified");
                ctx.throwIfErrors();
            }
        }
        List<TopicActivity> activities = topicActivityRepository.findBySessionIdOrderByOrderNoAsc(entity.getId());
        if (activities != null && !activities.isEmpty()) {
            activities.forEach(item -> item.setIsActive(false));
            topicActivityRepository.saveAll(activities);
        }
    }

    @Override
    protected void afterDelete(TopicSession entity) {
        if (entity.getChapter() != null && entity.getChapter().getTopic() != null) {
            resequenceTopicSessionNumbers(entity.getChapter().getTopic().getId());
        }
    }

    @Override
    protected BaseCrudRepository<TopicSession, Long> getRepository() {
        return topicSessionRepository;
    }

    @Override
    protected BaseMultiCrudMapper<TopicSession, TopicSessionRequest, TopicSessionSummaryResponse, TopicSessionDetailResponse> getMapper() {
        return topicSessionMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"content", "note"};
    }

    @Override
    protected void beforeCreate(TopicSession entity, TopicSessionRequest request, ValidationContext ctx) {
        TopicChapter chapter = null;
        if (request.getChapterId() != null) {
            chapter = topicChapterRepository.findById(request.getChapterId()).filter(e -> Boolean.TRUE.equals(e.getIsActive())).orElse(null);
            if (chapter == null) {
                ctx.add("chapterId", "Chapter not found with id: " + request.getChapterId());
            } else {
                entity.setChapter(chapter);
                if (chapter.getTopic() == null) {
                    ctx.add("chapterId", "Chapter must belong to a topic");
                } else if (chapter.getTopic().getStatus() != TopicStatus.DRAFT) {
                    ctx.add("topic", "Only DRAFT topic can be modified");
                }
            }
        } else {
            ctx.add("chapterId", "Chapter ID is required");
        }

        if (chapter != null && chapter.getTopic() != null) {
            List<TopicSession> chapterSessions = topicSessionRepository.findByChapterIdOrderBySessionNoAsc(chapter.getId());
            int maxOrderNo = chapterSessions.stream()
                    .map(s -> s.getOrderNo() != null ? s.getOrderNo() : s.getSessionNo())
                    .filter(Objects::nonNull)
                    .max(Integer::compareTo)
                    .orElse(0);
            entity.setOrderNo(maxOrderNo + 1);

            Long topicId = chapter.getTopic().getId();
            List<TopicSession> topicSessions = topicSessionRepository.findByChapter_Topic_IdOrderBySessionNoAsc(topicId);
            int maxSessionNo = topicSessions.stream()
                    .map(TopicSession::getSessionNo)
                    .filter(Objects::nonNull)
                    .max(Integer::compareTo)
                    .orElse(0);
            entity.setSessionNo(maxSessionNo + 1);
        }
    }

    @Override
    protected void afterCreate(TopicSession entity, TopicSessionRequest request) {
        if (entity.getChapter() != null && entity.getChapter().getTopic() != null) {
            resequenceTopicSessionNumbers(entity.getChapter().getTopic().getId());
        }
    }

    @Override
    protected void beforeUpdate(TopicSession entity, TopicSessionRequest request, ValidationContext ctx) {
        TopicChapter currentChapter = entity.getChapter();
        if (currentChapter != null && currentChapter.getTopic() != null) {
            if (currentChapter.getTopic().getStatus() != TopicStatus.DRAFT) {
                ctx.add("topic", "Only DRAFT topic can be modified");
            }
        }
        if (request.getChapterId() != null && currentChapter != null && !request.getChapterId().equals(currentChapter.getId())) {
            ctx.add("chapterId", "Cannot change chapter of a session via update. Use reorder outline instead.");
        }
        if (request.getSessionNo() != null && entity.getSessionNo() != null && !request.getSessionNo().equals(entity.getSessionNo())) {
            ctx.add("sessionNo", "Cannot change session number via update. Use reorder outline instead.");
        }
    }

    @Override
    public void resequenceTopicSessionNumbers(Long topicId) {
        if (topicId == null) return;
        List<TopicChapter> chapters = topicChapterRepository.findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(topicId);
        int sessionCounter = 1;
        List<TopicSession> sessionsToSave = new ArrayList<>();
        for (TopicChapter chapter : chapters) {
            List<TopicSession> sessions = topicSessionRepository.findByChapterIdOrderBySessionNoAsc(chapter.getId());
            sessions.sort((s1, s2) -> {
                Integer o1 = s1.getOrderNo() != null ? s1.getOrderNo() : s1.getSessionNo();
                Integer o2 = s2.getOrderNo() != null ? s2.getOrderNo() : s2.getSessionNo();
                if (o1 == null && o2 == null) return 0;
                if (o1 == null) return 1;
                if (o2 == null) return -1;
                return o1.compareTo(o2);
            });
            int chapterOrder = 1;
            for (TopicSession session : sessions) {
                session.setOrderNo(chapterOrder++);
                session.setSessionNo(sessionCounter++);
                sessionsToSave.add(session);
            }
        }
        if (!sessionsToSave.isEmpty()) {
            topicSessionRepository.saveAll(sessionsToSave);
            topicSessionRepository.flush();
        }
    }
}
