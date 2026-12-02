package fa.training.courseservice.init;

import fa.training.courseservice.course_manager.entites.AcademyBrand;
import fa.training.courseservice.course_manager.repositories.AcademyBrandRepository;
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
public class AcademyBrandDataInitializer implements CommandLineRunner {

    AcademyBrandRepository academyBrandRepository;

    @Override
    @Transactional
    public void run(String... args) {
        if (academyBrandRepository.count() > 0) return;
        upsert("HN",   "F-Ville Ha Noi");
        upsert("DN",   "F-Complex Da Nang");
        upsert("HUE",  "Hue Campus");
        upsert("QN",   "Quy Nhon Campus");
        upsert("HCM",  "F-Town HCM");
        upsert("NT",   "Nha Trang Campus");

        log.info("Ensured academy brand seed data: HN, DN, HUE, QN, HCM, NT.");
    }

    private void upsert(String code, String name) {
        AcademyBrand entity = academyBrandRepository.findByCode(code)
                .orElseGet(AcademyBrand::new);

        entity.setCode(code);
        entity.setName(name);
        entity.setIsActive(true);

        academyBrandRepository.save(entity);
    }
}
