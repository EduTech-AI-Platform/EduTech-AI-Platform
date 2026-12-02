package fa.training.courseservice.init;

import fa.training.courseservice.course_manager.entites.AcademyBrand;
import fa.training.courseservice.course_manager.entites.TechnicalGroup;
import fa.training.courseservice.course_manager.entites.Topic;
import fa.training.courseservice.course_manager.entites.TrainingProgram;
import fa.training.courseservice.course_manager.entites.TrainingProgramTopic;
import fa.training.courseservice.course_manager.enums.ProgramStatus;
import fa.training.courseservice.course_manager.repositories.AcademyBrandRepository;
import fa.training.courseservice.course_manager.repositories.TechnicalGroupRepository;
import fa.training.courseservice.course_manager.repositories.TopicRepository;
import fa.training.courseservice.course_manager.repositories.TrainingProgramRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Slf4j
@Order(16)
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TrainingProgramDataInitializer implements CommandLineRunner {

    TrainingProgramRepository trainingProgramRepository;
    TechnicalGroupRepository technicalGroupRepository;
    AcademyBrandRepository academyBrandRepository;
    TopicRepository topicRepository;

    @Override
    @Transactional
    public void run(String... args) {
        if (trainingProgramRepository.count() > 0) return;
        List<TechnicalGroup> existingGroups = technicalGroupRepository.findAll();
        if (existingGroups.isEmpty()) {
            log.info("No TechnicalGroup found. Skipping TrainingProgram seeding.");
            return;
        }

        TechnicalGroup defaultGroup = existingGroups.get(0);
        TechnicalGroup autoTestGroup = existingGroups.stream()
                .filter(g -> "AUTO_TEST".equalsIgnoreCase(g.getCode()))
                .findFirst()
                .orElse(defaultGroup);
        TechnicalGroup javaGroup = existingGroups.stream()
                .filter(g -> "JAVA".equalsIgnoreCase(g.getCode()))
                .findFirst()
                .orElse(defaultGroup);

        AcademyBrand hcmBrand = academyBrandRepository.findAll().stream()
                .filter(b -> "HCM".equalsIgnoreCase(b.getCode()))
                .findFirst()
                .orElse(null);

        AcademyBrand hnBrand = academyBrandRepository.findAll().stream()
                .filter(b -> "HN".equalsIgnoreCase(b.getCode()))
                .findFirst()
                .orElse(null);

        // Fetch topics for AIQE
        List<Topic> allTopics = topicRepository.findAll();
        List<Topic> autoTestTopics = allTopics.stream()
                .filter(t -> t.getTechnicalGroup() != null && "AUTO_TEST".equalsIgnoreCase(t.getTechnicalGroup().getCode()))
                .toList();

        // 1. Program 1: AIQE_BE_2026 v1.0
        TrainingProgram p1 = trainingProgramRepository.findAll().stream()
                .filter(p -> "AIQE_BE_2026".equalsIgnoreCase(p.getCode()) && "1.0".equals(p.getVersion()))
                .findFirst()
                .orElse(null);

        if (p1 == null) {
            p1 = TrainingProgram.builder()
                    .code("AIQE_BE_2026")
                    .version("1.0")
                    .name("AI-Assisted Quality Engineering Fresher")
                    .technicalGroup(autoTestGroup)
                    .academyBrand(hcmBrand)
                    .status(ProgramStatus.ACTIVE)
                    .contentLink("https://lms.fpt-software.com/course/aiqe-2026")
                    .description("Comprehensive program designed to prepare fresh engineers with automation testing, Playwright, MCP and AI-assisted defect analysis.")
                    .programTopics(new ArrayList<>())
                    .build();

            int order = 1;
            for (Topic t : autoTestTopics) {
                TrainingProgramTopic tpt = TrainingProgramTopic.builder()
                        .trainingProgram(p1)
                        .topic(t)
                        .displayOrder(order++)
                        .build();
                p1.getProgramTopics().add(tpt);
            }
            p1 = trainingProgramRepository.save(p1);
            log.info("Seeded TrainingProgram: {} v{} with {} topics", p1.getCode(), p1.getVersion(), p1.getProgramTopics().size());
        }

        // 2. Program 2: AIQE_BE_2026 v1.1 (cloned from v1.0)
        TrainingProgram p2 = trainingProgramRepository.findAll().stream()
                .filter(p -> "AIQE_BE_2026".equalsIgnoreCase(p.getCode()) && "1.1".equals(p.getVersion()))
                .findFirst()
                .orElse(null);

        if (p2 == null) {
            p2 = TrainingProgram.builder()
                    .code("AIQE_BE_2026")
                    .version("1.1")
                    .name("AI-Assisted Quality Engineering Fresher (Enhanced)")
                    .technicalGroup(autoTestGroup)
                    .academyBrand(null) // Universal / nationwide
                    .status(ProgramStatus.DRAFT)
                    .sourceProgram(p1)
                    .contentLink("https://lms.fpt-software.com/course/aiqe-2026-v11")
                    .description("Updated version 1.1 cloned from v1.0 with modern agent testing enhancements for all academy branches nationwide.")
                    .programTopics(new ArrayList<>())
                    .build();

            int order = 1;
            for (int i = 0; i < Math.min(5, autoTestTopics.size()); i++) {
                TrainingProgramTopic tpt = TrainingProgramTopic.builder()
                        .trainingProgram(p2)
                        .topic(autoTestTopics.get(i))
                        .displayOrder(order++)
                        .build();
                p2.getProgramTopics().add(tpt);
            }
            trainingProgramRepository.save(p2);
            log.info("Seeded TrainingProgram: {} v{}", p2.getCode(), p2.getVersion());
        }

        // 3. Program 3: JAVA_FRESHER v1.0
        TrainingProgram p3 = trainingProgramRepository.findAll().stream()
                .filter(p -> "JAVA_FRESHER".equalsIgnoreCase(p.getCode()) && "1.0".equals(p.getVersion()))
                .findFirst()
                .orElse(null);

        if (p3 == null) {
            p3 = TrainingProgram.builder()
                    .code("JAVA_FRESHER")
                    .version("1.0")
                    .name("Java Enterprise Backend Developer")
                    .technicalGroup(javaGroup)
                    .academyBrand(hnBrand)
                    .status(ProgramStatus.ACTIVE)
                    .contentLink("https://lms.fpt-software.com/course/java-fresher")
                    .description("Foundation to advanced Java programming covering OOP, Collections, Concurrency, JDBC, Spring Boot, and ORM Hibernate.")
                    .programTopics(new ArrayList<>())
                    .build();

            List<Topic> javaTopics = allTopics.stream()
                    .filter(t -> t.getTechnicalGroup() != null && "JAVA".equalsIgnoreCase(t.getTechnicalGroup().getCode()))
                    .toList();

            int order = 1;
            for (Topic t : javaTopics) {
                TrainingProgramTopic tpt = TrainingProgramTopic.builder()
                        .trainingProgram(p3)
                        .topic(t)
                        .displayOrder(order++)
                        .build();
                p3.getProgramTopics().add(tpt);
            }
            trainingProgramRepository.save(p3);
            log.info("Seeded TrainingProgram: {} v{}", p3.getCode(), p3.getVersion());
        }
    }
}
