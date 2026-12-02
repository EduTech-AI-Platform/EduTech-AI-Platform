package fa.training.courseservice.course_manager.entites;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.init.annotation.ResourcePermission;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalTime;

/**
 * Ca học trong mẫu (Slot Section).
 * Mỗi bản ghi mô tả: thứ mấy, ca thứ mấy, giờ bắt đầu, giờ kết thúc.
 * Unique theo (slotPattern, dayOfWeek, sectionNo).
 */
@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(
        name = "slot_sections",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_slot_section_pattern_day_no",
                        columnNames = {"slot_pattern_id", "day_of_week", "section_no"}
                )
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourcePermission("SLOT_SECTION")
public class SlotSection extends BaseEntity {

    /** Mẫu lịch mà ca này thuộc về. */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "slot_pattern_id", nullable = false)
    SlotPattern slotPattern;

    @Column(name = "slot_pattern_id", insertable = false, updatable = false)
    Long slotPatternId;

    /**
     * Thứ trong tuần. Lưu dạng String để dễ đọc trong DB.
     * Ví dụ: MONDAY, TUESDAY, WEDNESDAY, THURSDAY, FRIDAY, SATURDAY, SUNDAY.
     */
    @Enumerated(EnumType.STRING)
    @Column(name = "day_of_week", nullable = false, length = 10)
    DayOfWeek dayOfWeek;

    /** Ca thứ mấy trong ngày, bắt đầu từ 1. Ví dụ: 1 (sáng), 2 (chiều). */
    @Column(name = "section_no", nullable = false)
    Integer sectionNo;

    /** Giờ bắt đầu ca. Ví dụ: 08:00 */
    @Column(name = "start_time", nullable = false)
    LocalTime startTime;

    /** Giờ kết thúc ca, phải sau startTime. Ví dụ: 12:00 */
    @Column(name = "end_time", nullable = false)
    LocalTime endTime;

    // -------------------------------------------------------------------------
    // Computed helpers (không lưu DB)
    // -------------------------------------------------------------------------

    /**
     * Thời lượng ca học tính bằng phút.
     * Ví dụ: 08:00 → 12:00 = 240 phút.
     */
    @Transient
    public Integer getDurationMinutes() {
        if (startTime == null || endTime == null) return null;
        return (int) Duration.between(startTime, endTime).toMinutes();
    }
}
