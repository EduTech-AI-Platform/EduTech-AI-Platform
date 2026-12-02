package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.base.BaseMultiCrudDataIoController;
import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.TopicActivityRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicActivityDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicActivitySummaryResponse;
import fa.training.courseservice.course_manager.entites.TopicActivity;
import fa.training.courseservice.course_manager.repositories.TopicActivityRepository;
import fa.training.courseservice.course_manager.services.topic_activity.TopicActivityService;
import fa.training.courseservice.course_manager.utils.TopicActivityFilter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/topic-activities")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Topic Activity", description = "APIs for managing topic activities")
public class TopicActivityController
        extends BaseMultiCrudDataIoController<
                TopicActivity,
                Long,
                TopicActivityRequest,
                TopicActivitySummaryResponse,
                TopicActivityDetailResponse,
                TopicActivityFilter> {

    TopicActivityService topicActivityService;
    TopicActivityRepository topicActivityRepository;

    @Override
    protected BaseCrudRepository<TopicActivity, Long> getRepository() {
        return topicActivityRepository;
    }

    @Override
    protected Class<TopicActivity> getEntityClass() {
        return TopicActivity.class;
    }

    @Override
    protected BaseMultiCrudService<Long, TopicActivityRequest, TopicActivitySummaryResponse, TopicActivityDetailResponse, TopicActivityFilter> getService() {
        return topicActivityService;
    }
}
