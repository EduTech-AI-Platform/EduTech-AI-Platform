package fa.training.courseservice.init;

import fa.training.courseservice.course_manager.entites.TechnicalGroup;
import fa.training.courseservice.course_manager.repositories.TechnicalGroupRepository;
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
public class TechnicalGroupDataInitializer implements CommandLineRunner {

    TechnicalGroupRepository technicalGroupRepository;

    @Override
    @Transactional
    public void run(String... args) {
        if (technicalGroupRepository.count() > 0) return;
        upsert("AUTO_TEST", "Automation Test");
        upsert("JAVA", "Java Development");
        upsert("DOT_NET", ".NET Development");
        upsert("FRONTEND", "Frontend Development");
        upsert("DEVOPS", "DevOps & Cloud Engineering");

        log.info("Ensured technical group seed data: AUTO_TEST, JAVA, DOT_NET, FRONTEND, DEVOPS.");
    }

    private void upsert(String code, String name) {
        TechnicalGroup entity = technicalGroupRepository.findByCode(code)
                .orElseGet(TechnicalGroup::new);

        entity.setCode(code);
        entity.setName(name);
        entity.setIsActive(true);

        technicalGroupRepository.save(entity);
    }
}
