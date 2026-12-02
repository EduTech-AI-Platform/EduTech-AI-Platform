package fa.training.courseservice.course_manager.entites;

import org.hibernate.annotations.SQLRestriction;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.course_manager.enums.CalendarBlockType;
import fa.training.courseservice.init.annotation.ResourcePermission;
import jakarta.persistence.CascadeType;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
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

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * Khối môn học hoặc sự kiện trong lịch (Calendar Block).
 * Quản lý SlotPattern riêng của môn, giảng viên, trợ giảng, và danh sách các ngày học.
 */
@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(
        name = "calendar_blocks",
        indexes = {
                @Index(name = "idx_cal_block_version", columnList = "calendar_version_id"),
                @Index(name = "idx_cal_block_seq", columnList = "calendar_version_id, sequence_no")
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourcePermission("CALENDAR")
public class CalendarBlock extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "calendar_version_id", nullable = false)
    CalendarVersion calendarVersion;

    /** Liên kết với ClassTopic (nullable nếu là sự kiện như Opening Ceremony) */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "class_topic_id")
    ClassTopic classTopic;

    @Enumerated(EnumType.STRING)
    @Column(name = "block_type", nullable = false, length = 20)
    CalendarBlockType blockType;

    /** Tiêu đề hiển thị, ví dụ: [OC] Opening Ceremony, [L2_JA_JS] Java SE (1.0) */
    @Column(nullable = false, length = 255)
    String title;

    /** Display and ordering sequence (drag & drop support) */
    @Column(name = "sequence_no", nullable = false)
    Integer sequenceNo;

    /** Slot pattern specifically assigned to this block */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "slot_pattern_id")
    SlotPattern slotPattern;

    /** Starting section within day (default 1) */
    @Column(name = "start_section_no")
    @Builder.Default
    Integer startSectionNo = 1;

    /** Môn tiên quyết (nếu có) */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "prerequisite_block_id")
    CalendarBlock prerequisiteBlock;

    /** Danh sách ID giảng viên phụ trách môn */
    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "calendar_block_trainers", joinColumns = @JoinColumn(name = "calendar_block_id"))
    @Column(name = "user_id")
    @Builder.Default
    List<Long> trainerIds = new ArrayList<>();

    /** Danh sách ID trợ giảng phụ trách môn */
    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "calendar_block_mentors", joinColumns = @JoinColumn(name = "calendar_block_id"))
    @Column(name = "user_id")
    @Builder.Default
    List<Long> mentorIds = new ArrayList<>();

    /** Ngày bắt đầu của block (tính toán được) */
    @Column(name = "start_date")
    LocalDate startDate;

    /** Ngày kết thúc của block (tính toán được) */
    @Column(name = "end_date")
    LocalDate endDate;

    @SQLRestriction("is_active = true")
    @OneToMany(mappedBy = "calendarBlock", cascade = CascadeType.ALL, orphanRemoval = false)
    @OrderBy("dayNo ASC")
    @Builder.Default
    List<CalendarDay> calendarDays = new ArrayList<>();
}
