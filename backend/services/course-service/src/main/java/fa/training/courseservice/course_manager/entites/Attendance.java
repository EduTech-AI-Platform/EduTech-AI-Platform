package fa.training.courseservice.course_manager.entites;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.course_manager.enums.AttendanceStatus;
import fa.training.courseservice.init.annotation.ResourcePermission;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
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
        name = "attendances",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_attendance_enrollment_slot",
                        columnNames = {"enrollment_id", "attendance_date", "section_no"}
                )
        },
        indexes = {
                @Index(name = "idx_att_enrollment", columnList = "enrollment_id"),
                @Index(name = "idx_att_date", columnList = "attendance_date")
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourcePermission("ATTENDANCE")
public class Attendance extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "enrollment_id", nullable = false)
    Enrollment enrollment;

    @Column(name = "attendance_date", nullable = false)
    LocalDate attendanceDate;

    @Column(name = "section_no", nullable = false)
    Integer sectionNo;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    AttendanceStatus status;

    @Column(length = 500)
    String note;
}

