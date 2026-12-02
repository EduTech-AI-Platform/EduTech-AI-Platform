package fa.training.courseservice.init;

import fa.training.courseservice.course_manager.entites.AssessmentType;
import fa.training.courseservice.course_manager.repositories.AssessmentTypeRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Order(12)
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AssessmentTypeDataInitializer implements CommandLineRunner {

    AssessmentTypeRepository assessmentTypeRepository;

    @Override
    @Transactional
    public void run(String... args) {
        if (assessmentTypeRepository.count() > 0) return;
        upsert("QUIZ",                 "Quiz",                 1);
        upsert("ASSIGNMENT",           "Assignment",           2);
        upsert("FINAL_THEORY_TEST",    "Final Theory Test",    3);
        upsert("FINAL_PRACTICE_TEST",  "Final Practice Test",  4);
        upsert("PROJECT",              "Project",              5);

        log.info("Ensured assessment type seed data: QUIZ, ASSIGNMENT, FINAL_THEORY_TEST, FINAL_PRACTICE_TEST, PROJECT.");
    }

    private void upsert(String code, String name, int displayOrder) {
        AssessmentType entity = assessmentTypeRepository.findByCode(code)
                .orElseGet(AssessmentType::new);

        entity.setCode(code);
        entity.setName(name);
        entity.setDisplayOrder(displayOrder);
        entity.setIsActive(true);

        assessmentTypeRepository.save(entity);
    }
}
