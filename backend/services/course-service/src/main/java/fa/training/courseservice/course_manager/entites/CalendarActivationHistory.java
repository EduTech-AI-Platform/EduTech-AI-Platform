package fa.training.courseservice.course_manager.entites;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.init.annotation.ResourcePermission;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.time.LocalDateTime;

/**
 * Lưu vết lịch sử mỗi lần Activate Calendar của lớp.
 * Phục vụ audit log và xem lại diff ngày học, số học viên bị ảnh hưởng.
 */
@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(
        name = "calendar_activation_histories",
        indexes = {
                @Index(name = "idx_cah_class", columnList = "training_class_id")
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourcePermission("CALENDAR")
public class CalendarActivationHistory extends BaseEntity {

    @Column(name = "training_class_id", nullable = false)
    Long trainingClassId;

    @Column(name = "active_version_id", nullable = false)
    Long activeVersionId;

    @Column(name = "deactivated_version_id")
    Long deactivatedVersionId;

    @Column(name = "activated_by", nullable = false)
    Long activatedBy;

    @Column(name = "activated_at", nullable = false)
    LocalDateTime activatedAt;

    @Column(name = "affected_trainees_count", nullable = false)
    @Builder.Default
    Integer affectedTraineesCount = 0;

    @Column(columnDefinition = "TEXT")
    String reason;

    /** Snapshot JSON lưu lại diff ngày học và danh sách milestone thay đổi */
    @Column(name = "snapshot_diff_json", columnDefinition = "TEXT")
    String snapshotDiffJson;
}
