package fa.training.courseservice.course_manager.entites;

import org.hibernate.annotations.SQLRestriction;

import fa.training.courseservice.base.crud.domain.BaseEntity;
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
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * Ngày học cụ thể trong một khối môn học/sự kiện (Calendar Day).
 * Tương ứng với 1 buổi hoặc 1 ngày học thực tế (S047, S049, S051).
 */
@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(
        name = "calendar_days",
        indexes = {
                @Index(name = "idx_cal_day_block", columnList = "calendar_block_id"),
                @Index(name = "idx_cal_day_date", columnList = "calendar_date")
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourcePermission("CALENDAR")
public class CalendarDay extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "calendar_block_id", nullable = false)
    CalendarBlock calendarBlock;

    /** Ngày thứ mấy trong môn (1, 2, 3...) */
    @Column(name = "day_no", nullable = false)
    Integer dayNo;

    /** Tên ngày học (bắt buộc theo UI: Name*) */
    @Column(nullable = false, length = 255)
    String name;

    /** Ngày dương lịch diễn ra buổi học */
    @Column(name = "calendar_date", nullable = false)
    LocalDate date;

    /** Thứ trong tuần (MONDAY, TUESDAY...) */
    @Enumerated(EnumType.STRING)
    @Column(name = "day_of_week", nullable = false, length = 15)
    DayOfWeek dayOfWeek;

    /** Đánh dấu ngày nghỉ đột xuất/ngoài lịch */
    @Column(name = "is_off_day", nullable = false)
    @Builder.Default
    Boolean isOffDay = false;

    /** Ngày cố định không bị thuật toán domino tự dịch chuyển */
    @Column(name = "is_fixed_date", nullable = false)
    @Builder.Default
    Boolean isFixedDate = false;

    /** Liên kết với TopicSession gốc để truy vết */
    @Column(name = "source_topic_session_id")
    Long sourceTopicSessionId;

    @SQLRestriction("is_active = true")
    @OneToMany(mappedBy = "calendarDay", cascade = CascadeType.ALL, orphanRemoval = false)
    @OrderBy("orderNo ASC")
    @Builder.Default
    List<ScheduledActivity> scheduledActivities = new ArrayList<>();

    public LocalDate getLearningDate() {
        return date;
    }

    public void setLearningDate(LocalDate learningDate) {
        this.date = learningDate;
    }
}
