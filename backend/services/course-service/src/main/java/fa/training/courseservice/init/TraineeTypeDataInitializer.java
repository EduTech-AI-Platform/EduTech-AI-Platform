package fa.training.courseservice.init;

import fa.training.courseservice.course_manager.entites.TraineeType;
import fa.training.courseservice.course_manager.repositories.TraineeTypeRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Order(13)
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TraineeTypeDataInitializer implements CommandLineRunner {

    TraineeTypeRepository traineeTypeRepository;

    @Override
    @Transactional
    public void run(String... args) {
        if (traineeTypeRepository.count() > 0) return;
        upsert("FRESHER", "Fresher");
        upsert("INTERN",  "Intern");
        upsert("OJT",     "OJT");

        log.info("Ensured trainee type seed data: FRESHER, INTERN, OJT.");
    }

    private void upsert(String code, String name) {
        TraineeType entity = traineeTypeRepository.findByCode(code)
                .orElseGet(TraineeType::new);

        entity.setCode(code);
        entity.setName(name);
        entity.setIsActive(true);

        traineeTypeRepository.save(entity);
    }
}
