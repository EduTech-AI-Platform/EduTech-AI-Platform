package fa.training.courseservice.init;

import fa.training.courseservice.course_manager.entites.DeliveryType;
import fa.training.courseservice.course_manager.repositories.DeliveryTypeRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Order(14)
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DeliveryTypeDataInitializer implements CommandLineRunner {

    DeliveryTypeRepository deliveryTypeRepository;

    @Override
    @Transactional
    public void run(String... args) {
        if (deliveryTypeRepository.count() > 0) return;
        upsert("CONCEPT_LECTURE",  "Concept/Lecture");
        upsert("ASSIGNMENT_LAB",   "Assignment/Lab");
        upsert("GUIDES_REVIEW",    "Guides/Review");
        upsert("SEMINAR_WORKSHOP", "Seminar/Workshop");
        upsert("CLASS_MEETING",    "Class Meeting");
        upsert("TEST_QUIZ",        "Test/Quiz");
        upsert("EXAM",             "Exam");

        log.info("Ensured delivery type seed data: CONCEPT_LECTURE, ASSIGNMENT_LAB, GUIDES_REVIEW, SEMINAR_WORKSHOP, CLASS_MEETING, TEST_QUIZ, EXAM.");
    }

    private void upsert(String code, String name) {
        DeliveryType entity = deliveryTypeRepository.findByCode(code)
                .orElseGet(DeliveryType::new);

        entity.setCode(code);
        entity.setName(name);
        entity.setIsActive(true);

        deliveryTypeRepository.save(entity);
    }
}
