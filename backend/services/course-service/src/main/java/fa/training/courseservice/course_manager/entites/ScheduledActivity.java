package fa.training.courseservice.course_manager.entites;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.course_manager.enums.ContributionType;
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
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.time.LocalTime;

/**
 * Hoạt động đào tạo chi tiết được lên lịch trong ngày (Scheduled Activity).
 * Tương ứng với từng ca học, hoạt động giảng dạy, bài lab, bài thi (S048, S051).
 */
@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(
        name = "scheduled_activities",
        indexes = {
                @Index(name = "idx_sched_act_day", columnList = "calendar_day_id"),
                @Index(name = "idx_sched_act_order", columnList = "calendar_day_id, order_no")
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourcePermission("CALENDAR")
public class ScheduledActivity extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "calendar_day_id", nullable = false)
    CalendarDay calendarDay;

    /** Thứ tự hoạt động trong ngày */
    @Column(name = "order_no", nullable = false)
    Integer orderNo;

    /** Tên hoạt động (Bắt buộc theo UI: Name*) */
    @Column(nullable = false, length = 255)
    String name;

    /** Giảng viên / Người phụ trách (PIC) */
    @Column(name = "pic_user_id")
    Long picId;

    @Column(name = "pic_code", length = 100)
    String picCode;

    @Column(name = "pic_name", length = 255)
    String picName;

    /** Loại đóng góp / hình thức: Administration, Lecture, Test/Quiz, Assignment/Lab... */
    @Enumerated(EnumType.STRING)
    @Column(name = "contribution_type", length = 30)
    ContributionType contributionType;

    /** Định dạng đào tạo: Offline, Online, Self Learning */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "training_format_id")
    TrainingFormat trainingFormat;

    /** Thời lượng tính bằng phút */
    @Column(name = "duration_minutes")
    Integer durationMinutes;

    /** Ca học cụ thể (SlotSection) */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "slot_section_id")
    SlotSection slotSection;

    /** Giờ bắt đầu hoạt động */
    @Column(name = "from_time")
    LocalTime fromTime;

    /** Giờ kết thúc hoạt động */
    @Column(name = "to_time")
    LocalTime toTime;

    /** Phòng học liên kết từ danh mục TrainingRoom (nếu có) */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "training_room_id")
    TrainingRoom trainingRoom;

    /** Phòng học / Địa điểm diễn ra (tên phòng) */
    @Column(length = 255)
    String venue;

    /** Ghi chú, link học liệu hoặc lưu ý */
    @Column(columnDefinition = "TEXT")
    String notes;

    /** Liên kết với TopicActivity gốc nếu có */
    @Column(name = "source_topic_activity_id")
    Long sourceTopicActivityId;
}
