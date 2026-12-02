package fa.training.courseservice.init;

import fa.training.courseservice.course_manager.entites.AcademyBrand;
import fa.training.courseservice.course_manager.entites.ClassTopic;
import fa.training.courseservice.course_manager.entites.DeliveryType;
import fa.training.courseservice.course_manager.entites.TechnicalGroup;
import fa.training.courseservice.course_manager.entites.TraineeType;
import fa.training.courseservice.course_manager.entites.TrainingClass;
import fa.training.courseservice.course_manager.entites.TrainingFormat;
import fa.training.courseservice.course_manager.entites.TrainingProgram;
import fa.training.courseservice.course_manager.entites.TrainingProgramTopic;
import fa.training.courseservice.course_manager.enums.ClassStatus;
import fa.training.courseservice.course_manager.enums.ProgramStatus;
import fa.training.courseservice.course_manager.repositories.AcademyBrandRepository;
import fa.training.courseservice.course_manager.repositories.DeliveryTypeRepository;
import fa.training.courseservice.course_manager.repositories.TraineeTypeRepository;
import fa.training.courseservice.course_manager.repositories.TrainingClassRepository;
import fa.training.courseservice.course_manager.repositories.TrainingFormatRepository;
import fa.training.courseservice.course_manager.repositories.TrainingProgramRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;

@Slf4j
@Order(20)
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TrainingClassDataInitializer implements CommandLineRunner {

    TrainingClassRepository trainingClassRepository;
    TrainingProgramRepository trainingProgramRepository;
    AcademyBrandRepository academyBrandRepository;
    TraineeTypeRepository traineeTypeRepository;
    TrainingFormatRepository trainingFormatRepository;
    DeliveryTypeRepository deliveryTypeRepository;

    @Override
    @Transactional
    public void run(String... args) {
        if (trainingClassRepository.count() > 0) return;
        seedClass("HN26_FR_JAVA_01", "JAVA_FRESHER", "HN", ClassStatus.DRAFT,
                LocalDate.of(2026, 11, 2), LocalDate.of(2027, 1, 29), null, null);
        seedClass("HCM26_FR_JAVA_02", "JAVA_FRESHER", "HCM", ClassStatus.ONGOING,
                LocalDate.of(2026, 9, 7), LocalDate.of(2026, 12, 25),
                LocalDate.of(2026, 9, 7), null);
        seedClass("DN26_FR_AIQE_01", "AIQE_BE_2026", "DN", ClassStatus.COMPLETED,
                LocalDate.of(2026, 5, 4), LocalDate.of(2026, 8, 28),
                LocalDate.of(2026, 5, 4), LocalDate.of(2026, 8, 28));
        seedClass("QN26_FR_AIQE_02", "AIQE_BE_2026", "QN", ClassStatus.CANCELLED,
                LocalDate.of(2026, 11, 9), LocalDate.of(2027, 2, 5), null, null);

        log.info("Ensured sample training classes without replacing existing classes.");
    }

    private void seedClass(String code, String programCode, String brandCode, ClassStatus status,
                           LocalDate expectedStartDate, LocalDate expectedEndDate,
                           LocalDate actualStartDate, LocalDate actualEndDate) {
        if (trainingClassRepository.existsByCode(code)) {
            return;
        }
        TrainingProgram program = trainingProgramRepository.findByStatusAndIsActiveTrue(ProgramStatus.ACTIVE).stream()
                .filter(p -> programCode.equals(p.getCode()) && "1.0".equals(p.getVersion()))
                .findFirst().orElse(null);
        AcademyBrand academyBrand = academyBrandRepository.findByCode(brandCode)
                .filter(brand -> Boolean.TRUE.equals(brand.getIsActive()))
                .orElseGet(() -> academyBrandRepository.findAll().stream()
                        .filter(brand -> Boolean.TRUE.equals(brand.getIsActive()))
                        .findFirst().orElse(null));
        TraineeType traineeType = traineeTypeRepository.findByCode("FRESHER")
                .filter(type -> Boolean.TRUE.equals(type.getIsActive())).orElse(null);
        if (program == null || academyBrand == null || traineeType == null) {
            log.warn("Skipping training class {}: missing ACTIVE program {} v1.0, active brand {} or FRESHER trainee type.",
                    code, programCode, brandCode);
            return;
        }

        TrainingFormat trainingFormat = trainingFormatRepository.findByCode("OFFLINE")
                .filter(format -> Boolean.TRUE.equals(format.getIsActive())).orElse(null);
        DeliveryType deliveryType = deliveryTypeRepository.findByCode("CLASS")
                .filter(type -> Boolean.TRUE.equals(type.getIsActive())).orElse(null);
        TechnicalGroup skill = program.getTechnicalGroup();
        if (skill != null && !Boolean.TRUE.equals(skill.getIsActive())) {
            skill = null;
        }

        // Sample snapshots use the repository so completed/ongoing examples do not require API permissions.
        TrainingClass trainingClass = TrainingClass.builder()
                .code(code)
                .name(code)
                .program(program)
                .academyBrand(academyBrand)
                .location("Training room - " + code)
                .traineeType(traineeType)
                .trainingFormat(trainingFormat)
                .deliveryType(deliveryType)
                .skill(skill)
                .status(status)
                .plannedTraineeCount(20)
                .plannedRevenue(BigDecimal.ZERO)
                .globalSe(false)
                .jobRecommendation(false)
                .salaryPaid(true)
                .keyProgram(programCode)
                .scope("Unit")
                .subjectType("IT Technical")
                .expectedStartDate(expectedStartDate)
                .expectedEndDate(expectedEndDate)
                .actualStartDate(actualStartDate)
                .actualEndDate(actualEndDate)
                .note("Sample training class for development.")
                .isActive(true)
                .build();

        if (program.getProgramTopics() != null && !program.getProgramTopics().isEmpty()) {
            int seq = 1;
            for (TrainingProgramTopic pt : program.getProgramTopics()) {
                trainingClass.getClassTopics().add(ClassTopic.builder()
                        .trainingClass(trainingClass)
                        .topic(pt.getTopic())
                        .programTopic(pt)
                        .sequenceNo(seq++)
                        .instanceLabel(null)
                        .additional(false)
                        .build());
            }
        }

        trainingClassRepository.save(trainingClass);
        log.info("Seeded TrainingClass: {} ({}) using Program {} v{}.",
                code, status, program.getCode(), program.getVersion());
    }
}
