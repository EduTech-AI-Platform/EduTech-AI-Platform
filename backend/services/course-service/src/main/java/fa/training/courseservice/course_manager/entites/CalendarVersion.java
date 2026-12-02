package fa.training.courseservice.course_manager.entites;

import org.hibernate.annotations.SQLRestriction;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.course_manager.enums.CalendarStatus;
import fa.training.courseservice.init.annotation.ResourceMenu;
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
import jakarta.persistence.PostLoad;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.Version;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Phiên bản lịch đào tạo của một lớp (Training Calendar Version).
 * Hỗ trợ các trạng thái DRAFT, ACTIVE, INACTIVE và lưu vết lý do thay đổi.
 */
@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(
        name = "calendar_versions",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_calendar_version_class_version",
                        columnNames = {"training_class_id", "version"}
                )
        },
        indexes = {
                @Index(name = "idx_cal_ver_class", columnList = "training_class_id"),
                @Index(name = "idx_cal_ver_status", columnList = "status")
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourcePermission("CALENDAR")
@ResourceMenu(
        title = "Calendars",
        group = "Course Management",
        icon = "calendar",
        url = "/calendars",
        order = 8,
        permission = "CALENDAR_READ"
)
public class CalendarVersion extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "training_class_id", nullable = false)
    TrainingClass trainingClass;

    /** Major version, ví dụ: 1 trong 1.10 */
    @Column(name = "major_version")
    @Builder.Default
    Integer majorVersion = 1;

    /** Minor version, ví dụ: 10 trong 1.10 */
    @Column(name = "minor_version")
    @Builder.Default
    Integer minorVersion = 0;

    /** Khóa lạc quan chống Lost Update */
    @Version
    @Column(name = "version_lock")
    Long versionLock;

    /** Phiên bản, ví dụ: 1.0, 1.1, 1.2 */
    @Column(nullable = false, length = 20)
    String version;

    /** Tên lịch hiển thị, ví dụ: HCM26_FR_JAVA_03_TrainingCalendar_version_1.0 */
    @Column(name = "calendar_name", nullable = false, length = 255)
    String calendarName;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    CalendarStatus status = CalendarStatus.DRAFT;

    /** Lý do thay đổi / ghi chú phiên bản (bắt buộc khi Save as New Version) */
    @Column(name = "history_change", columnDefinition = "TEXT")
    String historyChange;

    /** Ngày bắt đầu của lớp */
    @Column(name = "class_start_date")
    LocalDate classStartDate;

    /** Ngày bắt đầu học môn đầu tiên */
    @Column(name = "actual_learning_start_date")
    LocalDate actualLearningStartDate;

    /** ID của phiên bản gốc nếu được nhân bản ra */
    @Column(name = "base_version_id")
    Long baseVersionId;

    @Column(name = "activated_at")
    LocalDateTime activatedAt;

    @Column(name = "activated_by")
    Long activatedBy;

    @SQLRestriction("is_active = true")
    @OneToMany(mappedBy = "calendarVersion", cascade = CascadeType.ALL, orphanRemoval = false)
    @OrderBy("sequenceNo ASC")
    @Builder.Default
    List<CalendarBlock> calendarBlocks = new ArrayList<>();

    @PrePersist
    @PreUpdate
    public void ensureMajorMinorVersion() {
        if (this.majorVersion == null || this.minorVersion == null) {
            parseVersionString();
        }
    }

    @PostLoad
    public void onPostLoad() {
        if (this.majorVersion == null || this.minorVersion == null) {
            parseVersionString();
        }
    }

    public void parseVersionString() {
        if (version != null && !version.trim().isEmpty()) {
            try {
                String clean = version.trim();
                if (clean.toLowerCase().startsWith("v")) {
                    clean = clean.substring(1);
                }
                String[] parts = clean.split("\\.");
                if (parts.length >= 1) {
                    this.majorVersion = Integer.parseInt(parts[0]);
                }
                if (parts.length >= 2) {
                    this.minorVersion = Integer.parseInt(parts[1]);
                }
            } catch (Exception ignored) {
                if (this.majorVersion == null) this.majorVersion = 1;
                if (this.minorVersion == null) this.minorVersion = 0;
            }
        }
        if (this.majorVersion == null) this.majorVersion = 1;
        if (this.minorVersion == null) this.minorVersion = 0;
    }
}
