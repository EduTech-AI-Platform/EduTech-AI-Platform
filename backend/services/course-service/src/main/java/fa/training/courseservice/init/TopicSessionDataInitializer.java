package fa.training.courseservice.init;

import fa.training.courseservice.course_manager.entites.Topic;
import fa.training.courseservice.course_manager.entites.TopicChapter;
import fa.training.courseservice.course_manager.entites.TopicSession;
import fa.training.courseservice.course_manager.repositories.TopicChapterRepository;
import fa.training.courseservice.course_manager.repositories.TopicRepository;
import fa.training.courseservice.course_manager.repositories.TopicSessionRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Order(17)
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TopicSessionDataInitializer implements CommandLineRunner {

    TopicSessionRepository topicSessionRepository;
    TopicChapterRepository topicChapterRepository;
    TopicRepository topicRepository;

    @Override
    @Transactional
    public void run(String... args) {
        if (topicSessionRepository.count() > 0) return;
        // Sessions for L2_JA_ORM (2.0)
        upsert("L2_JA_ORM", "2.0", 1, 1, "Session 1", null);
        upsert("L2_JA_ORM", "2.0", 1, 2, "Session 2", null);
        upsert("L2_JA_ORM", "2.0", 2, 3, "Session 3", null);
        upsert("L2_JA_ORM", "2.0", 2, 4, "Session 4", null);
        upsert("L2_JA_ORM", "2.0", 3, 5, "Session 5", null);
        upsert("L2_JA_ORM", "2.0", 3, 6, "Session 6", null);
        upsert("L2_JA_ORM", "2.0", 4, 7, "Session 7", null);

        // Sessions for L4_AIQE_PSFR (1.1)
        upsert("L4_AIQE_PSFR", "1.1", 1, 1, "Session 1", null);
        upsert("L4_AIQE_PSFR", "1.1", 1, 2, "Session 2", null);
        upsert("L4_AIQE_PSFR", "1.1", 2, 3, "Session 3", null);
        upsert("L4_AIQE_PSFR", "1.1", 2, 4, "Session 4", null);
        upsert("L4_AIQE_PSFR", "1.1", 3, 5, "Session 5", null);
        upsert("L4_AIQE_PSFR", "1.1", 3, 6, "Session 6", null);
        upsert("L4_AIQE_PSFR", "1.1", 4, 7, "Session 7", null);

        log.info("Ensured topic session seed data: L2_JA_ORM (7 sessions), L4_AIQE_PSFR (7 sessions).");
    }

    private void upsert(String topicCode, String version, int chapterOrderNo, int sessionNo, String content, String note) {
        Topic topic = topicRepository.findByCodeAndVersion(topicCode, version).orElse(null);
        if (topic == null) {
            log.warn("Skipping session seed: topic {} version {} not found.", topicCode, version);
            return;
        }

        TopicChapter chapter = topicChapterRepository.findByTopicIdAndOrderNo(topic.getId(), chapterOrderNo).orElse(null);
        if (chapter == null) {
            log.warn("Skipping session seed: chapter order {} for topic {} version {} not found.",
                    chapterOrderNo, topicCode, version);
            return;
        }

        TopicSession entity = topicSessionRepository.findByChapter_Topic_IdAndSessionNo(topic.getId(), sessionNo)
                .orElseGet(TopicSession::new);

        entity.setChapter(chapter);
        entity.setSessionNo(sessionNo);
        entity.setContent(content);
        entity.setNote(note);
        entity.setIsActive(true);

        topicSessionRepository.save(entity);
    }
}
