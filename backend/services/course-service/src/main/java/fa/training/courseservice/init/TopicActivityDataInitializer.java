package fa.training.courseservice.init;

import fa.training.courseservice.course_manager.entites.DeliveryType;
import fa.training.courseservice.course_manager.entites.Topic;
import fa.training.courseservice.course_manager.entites.TopicActivity;
import fa.training.courseservice.course_manager.entites.TopicSession;
import fa.training.courseservice.course_manager.entites.TrainingFormat;
import fa.training.courseservice.course_manager.repositories.DeliveryTypeRepository;
import fa.training.courseservice.course_manager.repositories.TopicActivityRepository;
import fa.training.courseservice.course_manager.repositories.TopicRepository;
import fa.training.courseservice.course_manager.repositories.TopicSessionRepository;
import fa.training.courseservice.course_manager.repositories.TrainingFormatRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Slf4j
@Order(18)
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TopicActivityDataInitializer implements CommandLineRunner {

    TopicActivityRepository topicActivityRepository;
    TopicRepository topicRepository;
    TopicSessionRepository topicSessionRepository;
    DeliveryTypeRepository deliveryTypeRepository;
    TrainingFormatRepository trainingFormatRepository;

    @Override
    @Transactional
    public void run(String... args) {
        if (topicActivityRepository.count() > 0) return;
        seedTopic("L4_AIQE_PSFR", "1.1", List.of(
                "Professional communication\nWorkplace collaboration\nFeedback and reporting\nCareer readiness",
                "Practice workplace communication and team collaboration",
                "Defect triage\nRoot cause discussion\nQuality reporting",
                "Analyze defects and prepare a quality report",
                "Career readiness\nPortfolio preparation\nInterview techniques",
                "Mock interview and portfolio review",
                "Professional skills and final readiness exam"));
        seedTopic("L2_JA_ORM", "2.0", List.of(
                "Hibernate Introduction\nHibernate Mapping\nHibernate\nMapping associations and relationships",
                "Long Assignment - problem 1",
                "Hibernate Queries and Criteria",
                "Long Assignment - problem 2",
                "Hibernate Caching and Validator\nFirst-level cache\nSecond-level cache\nBean validation",
                "Long Assignment - problem 3",
                "Final Exam"));

        log.info("Ensured sample topic activities without replacing existing activities.");
    }

    private void seedTopic(String code, String version, List<String> contents) {
        Topic topic = topicRepository.findByCodeAndVersion(code, version).orElse(null);
        if (topic == null) {
            log.info("Skipping activity seed: topic {} version {} not found.", code, version);
            return;
        }

        List<TopicSession> sessions =
                topicSessionRepository.findByChapter_Topic_IdOrderBySessionNoAsc(topic.getId());
        for (TopicSession session : sessions) {
            int sessionNo = session.getSessionNo();
            if (sessionNo < 1 || sessionNo > contents.size()
                    || topicActivityRepository.existsBySessionIdAndOrderNoAndIsActiveTrue(session.getId(), 1)) {
                continue;
            }

            String deliveryCode = sessionNo == 7 ? "EXAM"
                    : sessionNo % 2 == 0 ? "ASSIGNMENT_LAB" : "CONCEPT_LECTURE";
            String formatCode = "CONCEPT_LECTURE".equals(deliveryCode) ? "ONLINE" : "OFFLINE";
            DeliveryType deliveryType = deliveryTypeRepository.findByCode(deliveryCode).orElse(null);
            TrainingFormat trainingFormat = trainingFormatRepository.findByCode(formatCode).orElse(null);
            if (deliveryType == null || trainingFormat == null) {
                log.warn("Skipping activity seed for session {} of topic {}: missing {} or {}.",
                        sessionNo, code, deliveryCode, formatCode);
                continue;
            }

            TopicActivity activity = new TopicActivity();
            activity.setSession(session);
            activity.setOrderNo(1);
            activity.setContent(contents.get(sessionNo - 1));
            activity.setDeliveryType(deliveryType);
            activity.setTrainingFormat(trainingFormat);
            activity.setDurationMinutes(240);
            activity.setMaterialsNote("CONCEPT_LECTURE".equals(deliveryCode)
                    ? "Slides and examples provided by the trainer.\nPrepare the training environment before class."
                    : null);
            activity.setIsActive(true);
            topicActivityRepository.save(activity);
        }
    }
}
