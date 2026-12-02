package fa.training.courseservice.course_manager.entites;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.course_manager.enums.EnrollmentMilestoneStatus;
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
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.time.LocalDate;

/**
 * Cột mốc đào tạo của từng học viên (Enrollment).
 * Ghi nhận khoảng ngày học hiệu lực và trạng thái tiến độ (PASSED, FAILED, IN_PROGRESS, EXEMPTED...).
 */
@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(
        name = "enrollment_milestones",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_enrollment_milestone", columnNames = {"enrollment_id", "class_milestone_id"})
        },
        indexes = {
                @Index(name = "idx_em_enrollment", columnList = "enrollment_id"),
                @Index(name = "idx_em_milestone", columnList = "class_milestone_id")
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourcePermission("MILESTONE")
public class EnrollmentMilestone extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "enrollment_id", nullable = false)
    Enrollment enrollment;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "class_milestone_id", nullable = false)
    ClassMilestone classMilestone;

    /** Khoảng ngày bắt đầu có hiệu lực đối với học viên này */
    @Column(name = "start_date", nullable = false)
    LocalDate startDate;

    /** Khoảng ngày kết thúc có hiệu lực đối với học viên này */
    @Column(name = "end_date", nullable = false)
    LocalDate endDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    @Builder.Default
    EnrollmentMilestoneStatus status = EnrollmentMilestoneStatus.NOT_STARTED;
}
