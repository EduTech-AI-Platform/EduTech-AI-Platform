package fa.training.courseservice.course_manager.entites;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.course_manager.enums.CalendarBlockType;
import fa.training.courseservice.course_manager.enums.MilestoneTopicFlag;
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
 * Môn học nằm trong một Kỳ Milestone.
 * Quản lý khoảng ngày, Max Score, Passing Score, Weighted Number (phút), cờ NEW / OVER_SCHEDULED.
 */
@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(
        name = "class_milestone_topics",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_cm_topic", columnNames = {"class_milestone_id", "topic_code", "topic_version"})
        },
        indexes = {
                @Index(name = "idx_cmt_milestone", columnList = "class_milestone_id"),
                @Index(name = "idx_cmt_block", columnList = "calendar_block_id")
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourcePermission("MILESTONE")
public class ClassMilestoneTopic extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "class_milestone_id", nullable = false)
    ClassMilestone classMilestone;

    @Column(name = "topic_code", nullable = false, length = 100)
    String topicCode;

    @Column(name = "topic_version", nullable = false, length = 20)
    String topicVersion;

    @Column(name = "topic_name", length = 255)
    String topicName;

    @Column(name = "start_date", nullable = false)
    LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    LocalDate endDate;

    /** Điểm tối đa (thường là 10.0) */
    @Column(name = "max_score", nullable = false)
    @Builder.Default
    Double maxScore = 10.0;

    /** Điểm đạt yêu cầu (6.0 hoặc 7.0) */
    @Column(name = "passing_score", nullable = false)
    @Builder.Default
    Double passingScore = 6.0;

    /** Tổng thời lượng đào tạo tính bằng PHÚT (180, 480, 960, 1920, 3840...) */
    @Column(name = "weighted_number", nullable = false)
    Integer weightedNumber;

    /** Block nguồn sinh ra topic này trong Calendar (nếu có) */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "calendar_block_id")
    CalendarBlock calendarBlock;

    /** Loại block: TOPIC hoặc EVENT */
    @Enumerated(EnumType.STRING)
    @Column(name = "block_type", length = 30)
    @Builder.Default
    CalendarBlockType blockType = CalendarBlockType.TOPIC;

    /** Cờ hiển thị: NONE, NEW, OVER_SCHEDULED */
    @Enumerated(EnumType.STRING)
    @Column(length = 30)
    @Builder.Default
    MilestoneTopicFlag flag = MilestoneTopicFlag.NONE;
}
