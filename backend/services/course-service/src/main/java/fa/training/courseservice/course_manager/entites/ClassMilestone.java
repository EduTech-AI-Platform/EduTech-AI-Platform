package fa.training.courseservice.course_manager.entites;

import org.hibernate.annotations.SQLRestriction;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.course_manager.enums.CheckpointType;
import fa.training.courseservice.course_manager.enums.MilestoneStatus;
import fa.training.courseservice.init.annotation.ResourcePermission;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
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
import java.util.ArrayList;
import java.util.List;

/**
 * Cột mốc đào tạo cấp Kỳ (tháng) của lớp, ví dụ: 'Jun - 2026', 'Jul - 2026'.
 * Chứa danh sách các topics diễn ra trong kỳ đó.
 */
@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(
        name = "class_milestones",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_class_milestone_key", columnNames = {"training_class_id", "milestone_key"})
        },
        indexes = {
                @Index(name = "idx_cm_class", columnList = "training_class_id")
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourcePermission("MILESTONE")
public class ClassMilestone extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "training_class_id", nullable = false)
    TrainingClass trainingClass;

    /** Khóa định danh ổn định giữa các version, ví dụ: '2026-06' */
    @Column(name = "milestone_key", nullable = false, length = 50)
    String milestoneKey;

    /** Tên hiển thị của kỳ: 'Jun - 2026', 'Jul - 2026' */
    @Column(nullable = false, length = 100)
    String name;

    @Column(name = "start_date", nullable = false)
    LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    LocalDate endDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "checkpoint_type", nullable = false, length = 30)
    @Builder.Default
    CheckpointType checkpointType = CheckpointType.STANDARD;

    @Column(name = "salary_paid", nullable = false)
    @Builder.Default
    Boolean salaryPaid = false;

    @Column(name = "baselined", nullable = false)
    @Builder.Default
    Boolean baselined = false;

    @Column(name = "order_index", nullable = false)
    Integer orderIndex;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    @Builder.Default
    MilestoneStatus status = MilestoneStatus.PENDING;

    @Column(name = "source_calendar_version_id")
    Long sourceCalendarVersionId;

    @SQLRestriction("is_active = true")
    @OneToMany(mappedBy = "classMilestone", cascade = CascadeType.ALL, orphanRemoval = false)
    @OrderBy("startDate ASC")
    @Builder.Default
    List<ClassMilestoneTopic> topics = new ArrayList<>();
}
