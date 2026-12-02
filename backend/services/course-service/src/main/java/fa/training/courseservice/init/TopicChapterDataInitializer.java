package fa.training.courseservice.init;

import fa.training.courseservice.course_manager.entites.Topic;
import fa.training.courseservice.course_manager.entites.TopicChapter;
import fa.training.courseservice.course_manager.repositories.TopicChapterRepository;
import fa.training.courseservice.course_manager.repositories.TopicRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Order(16)
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TopicChapterDataInitializer implements CommandLineRunner {

    TopicChapterRepository topicChapterRepository;
    TopicRepository topicRepository;

    @Override
    @Transactional
    public void run(String... args) {
        if (topicChapterRepository.count() > 0) return;
        // Chapters for L2_JA_ORM (2.0)
        upsert("L2_JA_ORM", "2.0", 1, "Hibernate Mapping and Relationship");
        upsert("L2_JA_ORM", "2.0", 2, "Queries and Criteria");
        upsert("L2_JA_ORM", "2.0", 3, "Hibernate Caching and Validator");
        upsert("L2_JA_ORM", "2.0", 4, "Final Test");

        // Chapters for L4_AIQE_PSFR (1.1)
        upsert("L4_AIQE_PSFR", "1.1", 1, "Workplace Communication & Collaboration");
        upsert("L4_AIQE_PSFR", "1.1", 2, "Defect Triage & Quality Reporting");
        upsert("L4_AIQE_PSFR", "1.1", 3, "Career Readiness & Portfolio Preparation");
        upsert("L4_AIQE_PSFR", "1.1", 4, "Final Readiness Exam");

        log.info("Ensured topic chapter seed data: L2_JA_ORM (4 chapters), L4_AIQE_PSFR (4 chapters).");
    }

    private void upsert(String topicCode, String version, int orderNo, String name) {
        Topic topic = topicRepository.findByCodeAndVersion(topicCode, version).orElse(null);
        if (topic == null) {
            log.warn("Skipping chapter seed: topic {} version {} not found.", topicCode, version);
            return;
        }

        TopicChapter entity = topicChapterRepository.findByTopicIdAndOrderNo(topic.getId(), orderNo)
                .orElseGet(TopicChapter::new);

        entity.setTopic(topic);
        entity.setOrderNo(orderNo);
        entity.setName(name);
        entity.setIsActive(true);

        topicChapterRepository.save(entity);
    }
}
