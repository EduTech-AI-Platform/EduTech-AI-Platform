package fa.training.courseservice.init;

import fa.training.courseservice.course_manager.entites.Enrollment;
import fa.training.courseservice.course_manager.entites.TrainingClass;
import fa.training.courseservice.course_manager.enums.EnrollmentStatus;
import fa.training.courseservice.course_manager.repositories.EnrollmentRepository;
import fa.training.courseservice.course_manager.repositories.TrainingClassRepository;
import fa.training.courseservice.usermanagement.integration.UserDirectoryClient;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

@Slf4j
@Order(22)
@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class EnrollmentDataInitializer implements CommandLineRunner {

    EnrollmentRepository enrollmentRepository;
    TrainingClassRepository trainingClassRepository;
    UserDirectoryClient userDirectoryClient;

    @Override
    @Transactional
    public void run(String... args) {
        if (enrollmentRepository.count() > 0) return;
        TrainingClass trainingClass = trainingClassRepository.findAll().stream().findFirst().orElse(null);
        if (trainingClass == null) {
            log.warn("No training class found. Skipping enrollment seeding.");
            return;
        }

        UserDirectoryClient.TraineeSummary trainee = userDirectoryClient.findTraineeByCode("TR001245")
                .orElse(null);
        if (trainee == null) {
            log.info("Trainee TR001245 not reachable from user-service yet. Skipping seed enrollment.");
            return;
        }

        Enrollment enrollment = enrollmentRepository.findByTrainingClassIdAndTraineeId(trainingClass.getId(), trainee.id())
                .orElseGet(() -> Enrollment.builder()
                        .trainingClass(trainingClass)
                        .traineeId(trainee.id())
                        .traineeCode(trainee.traineeCode())
                        .traineeName(trainee.fullName())
                        .traineeEmail(trainee.email())
                        .traineeAccount(trainee.account())
                        .build());

        enrollment.setStatus(EnrollmentStatus.ACTIVE);
        enrollment.setEnrolledDate(LocalDate.of(2026, 11, 2));
        enrollment.setStatusReason("Hoãn vì lý do sức khỏe");
        enrollment.setIsActive(true);

        enrollmentRepository.save(enrollment);
        log.info("Ensured seed enrollment for class {} and trainee {}.", trainingClass.getCode(), trainee.traineeCode());
    }
}
