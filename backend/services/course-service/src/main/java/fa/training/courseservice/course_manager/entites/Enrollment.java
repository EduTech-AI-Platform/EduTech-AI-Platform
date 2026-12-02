package fa.training.courseservice.course_manager.entites;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.courseservice.base.dataio.exporter.annotation.ExportField;
import fa.training.courseservice.base.dataio.importer.annotation.ImportField;
import fa.training.courseservice.base.dataio.template.annotation.ImportEntity;
import fa.training.courseservice.course_manager.enums.EnrollmentStatus;
import fa.training.courseservice.init.annotation.ResourceMenu;
import fa.training.courseservice.init.annotation.ResourcePermission;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.time.LocalDate;

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(
        name = "enrollments",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_enrollment_class_trainee", columnNames = {"training_class_id", "trainee_id"})
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourcePermission("ENROLLMENT")
@ImportEntity("enrollment")
@ExportEntity(fileName = "enrollments", sheetName = "Enrollments")
@ResourceMenu(
        title = "Enrollments",
        group = "Course Management",
        icon = "users",
        url = "/enrollments",
        order = 6,
        permission = "ENROLLMENT_READ"
)
public class Enrollment extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "training_class_id", nullable = false)
    @ImportField(name = "Class Code", lookupEntity = TrainingClass.class, lookupField = "code", required = true)
    @ExportField(name = "Class Code", relation = true, path = "code")
    TrainingClass trainingClass;

    @Column(name = "trainee_id", nullable = false)
    Long traineeId;

    @Column(name = "trainee_code", length = 100)
    @ImportField(name = "Trainee Code", required = true)
    @ExportField(name = "Trainee Code")
    String traineeCode;

    @Column(name = "trainee_name", length = 255)
    String traineeName;

    @Column(name = "trainee_email", length = 255)
    String traineeEmail;

    @Column(name = "trainee_account", length = 100)
    String traineeAccount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    @Builder.Default
    @ImportField(name = "Status")
    @ExportField(name = "Status")
    EnrollmentStatus status = EnrollmentStatus.ACTIVE;

    @Column(nullable = false)
    @ImportField(name = "Enrolled Date", required = true)
    @ExportField(name = "Enrolled Date", dateFormat = "yyyy-MM-dd")
    LocalDate enrolledDate;

    @ImportField(name = "Ended Date")
    @ExportField(name = "Ended Date", dateFormat = "yyyy-MM-dd")
    LocalDate endedDate;

    @Column(length = 500)
    @ImportField(name = "Status Reason")
    @ExportField(name = "Status Reason")
    String statusReason;
}
