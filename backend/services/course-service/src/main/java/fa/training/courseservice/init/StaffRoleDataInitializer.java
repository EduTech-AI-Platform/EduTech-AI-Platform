package fa.training.courseservice.init;

import fa.training.courseservice.course_manager.entites.StaffRole;
import fa.training.courseservice.course_manager.repositories.StaffRoleRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Order(15)
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class StaffRoleDataInitializer implements CommandLineRunner {

    StaffRoleRepository staffRoleRepository;

    @Override
    @Transactional
    public void run(String... args) {
        if (staffRoleRepository.count() > 0) return;
        upsert(StaffRole.CLASS_ADMIN, "Class Admin", "Class Administrator managing class operations and trainees");
        upsert(StaffRole.TRAINER, "Trainer", "Instructor delivering training content and assessments");
        upsert(StaffRole.MASTER_TRAINER, "Master Trainer", "Lead trainer responsible for curriculum delivery and mentoring");
        upsert(StaffRole.PIC, "PIC", "Person in charge coordinating class stakeholders and outcomes");

        log.info("Ensured StaffRole seed data: CLASS_ADMIN, TRAINER, MASTER_TRAINER, PIC.");
    }

    private void upsert(String code, String name, String description) {
        StaffRole entity = staffRoleRepository.findByCode(code)
                .orElseGet(StaffRole::new);

        entity.setCode(code);
        entity.setName(name);
        entity.setDescription(description);
        entity.setIsActive(true);

        staffRoleRepository.save(entity);
    }
}
