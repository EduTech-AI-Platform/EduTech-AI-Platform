package fa.training.courseservice.init;

import fa.training.courseservice.course_manager.entites.AssessmentType;
import fa.training.courseservice.course_manager.entites.Topic;
import fa.training.courseservice.course_manager.entites.TopicAssessment;
import fa.training.courseservice.course_manager.repositories.AssessmentTypeRepository;
import fa.training.courseservice.course_manager.repositories.TopicAssessmentRepository;
import fa.training.courseservice.course_manager.repositories.TopicRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Slf4j
@Order(19)
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TopicAssessmentDataInitializer implements CommandLineRunner {

    TopicAssessmentRepository topicAssessmentRepository;
    TopicRepository topicRepository;
    AssessmentTypeRepository assessmentTypeRepository;

    @Override
    @Transactional
    public void run(String... args) {
        if (topicAssessmentRepository.count() > 0) return;
        List<Topic> topics = topicRepository.findAll();
        if (topics.isEmpty()) {
            log.info("No topics found. Skipping TopicAssessment seed.");
            return;
        }

        AssessmentType quizType = assessmentTypeRepository.findByCode("QUIZ").orElse(null);
        AssessmentType assignmentType = assessmentTypeRepository.findByCode("ASSIGNMENT").orElse(null);
        AssessmentType finalTheoryType = assessmentTypeRepository.findByCode("FINAL_THEORY_TEST").orElse(null);
        AssessmentType finalPracticeType = assessmentTypeRepository.findByCode("FINAL_PRACTICE_TEST").orElse(null);

        for (Topic topic : topics) {
            if (topicAssessmentRepository.findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(topic.getId()).isEmpty()) {
                if (assignmentType != null) {
                    upsertAssessment(topic, assignmentType, 3, new BigDecimal("20.00"), 1, "Mark 3 Assignment\n80%");
                }
                if (finalTheoryType != null) {
                    upsertAssessment(topic, finalTheoryType, 1, new BigDecimal("20.00"), 2, "25% theory (to do in 1h)\n75% practice (to do in 3.0 h)");
                }
                if (finalPracticeType != null) {
                    upsertAssessment(topic, finalPracticeType, 1, new BigDecimal("60.00"), 3, "Comprehensive practical exam");
                }
            }
        }

        log.info("Ensured TopicAssessment seed data for {} topics.", topics.size());
    }

    private void upsertAssessment(
            Topic topic,
            AssessmentType type,
            int quantity,
            BigDecimal weightPercent,
            int orderNo,
            String note
    ) {
        if (topicAssessmentRepository.existsByTopicIdAndAssessmentTypeIdAndIsActiveTrue(topic.getId(), type.getId())) {
            return;
        }

        TopicAssessment assessment = TopicAssessment.builder()
                .topic(topic)
                .assessmentType(type)
                .quantity(quantity)
                .weightPercent(weightPercent)
                .orderNo(orderNo)
                .note(note)
                .isActive(true)
                .build();

        topicAssessmentRepository.save(assessment);
    }
}
