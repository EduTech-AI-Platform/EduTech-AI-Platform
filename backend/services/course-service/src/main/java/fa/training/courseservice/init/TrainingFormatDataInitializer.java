package fa.training.courseservice.init;

import fa.training.courseservice.course_manager.entites.TrainingFormat;
import fa.training.courseservice.course_manager.repositories.TrainingFormatRepository;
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
public class TrainingFormatDataInitializer implements CommandLineRunner {

    TrainingFormatRepository trainingFormatRepository;

    @Override
    @Transactional
    public void run(String... args) {
        if (trainingFormatRepository.count() > 0) return;
        upsert("ONLINE",     "Online Virtual Classroom",      1);
        upsert("OFFLINE",    "In-person Classroom Training",  2);
        upsert("HYBRID",     "Blended Learning (Hybrid)",     3);
        upsert("SELF_PACED", "Self-paced E-Learning",         4);

        log.info("Ensured training format seed data: ONLINE, OFFLINE, HYBRID, SELF_PACED.");
    }

    private void upsert(String code, String name, int displayOrder) {
        TrainingFormat entity = trainingFormatRepository.findByCode(code)
                .orElseGet(TrainingFormat::new);

        entity.setCode(code);
        entity.setName(name);
        entity.setDisplayOrder(displayOrder);
        entity.setIsActive(true);

        trainingFormatRepository.save(entity);
    }
}
