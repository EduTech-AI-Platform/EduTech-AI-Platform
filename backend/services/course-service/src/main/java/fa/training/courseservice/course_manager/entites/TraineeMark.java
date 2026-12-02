package fa.training.courseservice.course_manager.entites;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.init.annotation.ResourcePermission;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.validation.constraints.NotNull;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.math.BigDecimal;

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(
        name = "trainee_marks",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_trainee_mark", columnNames = {"enrollment_id", "topic_assessment_id", "slot_no"})
        },
        indexes = {
                @Index(name = "idx_trainee_mark_enrollment", columnList = "enrollment_id"),
                @Index(name = "idx_trainee_mark_topic_assessment", columnList = "topic_assessment_id")
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourcePermission("TRAINEE_MARK")
public class TraineeMark extends BaseEntity {

    @NotNull(message = "Enrollment is required")
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "enrollment_id", nullable = false)
    Enrollment enrollment;

    @NotNull(message = "Topic assessment is required")
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "topic_assessment_id", nullable = false)
    TopicAssessment topicAssessment;

    @NotNull(message = "Slot number is required")
    @Column(name = "slot_no", nullable = false)
    Integer slotNo;

    @NotNull(message = "Score is required")
    @Column(nullable = false, precision = 4, scale = 2)
    BigDecimal score;
}

