package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.base.BaseMultiCrudDataIoController;
import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.TopicSessionRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicSessionDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicSessionSummaryResponse;
import fa.training.courseservice.course_manager.entites.TopicSession;
import fa.training.courseservice.course_manager.repositories.TopicSessionRepository;
import fa.training.courseservice.course_manager.services.topic_session.TopicSessionService;
import fa.training.courseservice.course_manager.utils.TopicSessionFilter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/topic-session")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Topic Session", description = "APIs for managing topic sessions")
public class TopicSessionController
        extends BaseMultiCrudDataIoController<
                TopicSession,
                Long,
                TopicSessionRequest,
                TopicSessionSummaryResponse,
                TopicSessionDetailResponse,
                TopicSessionFilter> {

    TopicSessionService topicSessionService;
    TopicSessionRepository topicSessionRepository;

    @Override
    protected BaseCrudRepository<TopicSession, Long> getRepository() {
        return topicSessionRepository;
    }

    @Override
    protected Class<TopicSession> getEntityClass() {
        return TopicSession.class;
    }

    @Override
    protected BaseMultiCrudService<Long, TopicSessionRequest, TopicSessionSummaryResponse, TopicSessionDetailResponse, TopicSessionFilter> getService() {
        return topicSessionService;
    }
}
