package fa.training.courseservice.course_manager.entites;

import org.hibernate.annotations.ColumnDefault;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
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

@Entity
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Table(
        name = "class_topics",
        indexes = {
                @Index(name = "idx_class_topics_class", columnList = "training_class_id"),
                @Index(name = "idx_class_topics_topic", columnList = "topic_id")
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ClassTopic {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;

    @Column(name = "is_active", nullable = false)
    @ColumnDefault("true")
    @Builder.Default
    Boolean isActive = true;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "training_class_id", nullable = false)
    TrainingClass trainingClass;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "topic_id", nullable = false)
    Topic topic;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "program_topic_id")
    TrainingProgramTopic programTopic;

    @Column(name = "sequence_no", nullable = false)
    Integer sequenceNo;

    @Column(name = "instance_label", length = 100)
    String instanceLabel;

    @Column(nullable = false)
    @Builder.Default
    boolean additional = false;

    @Column(name = "mark_locked", nullable = false)
    @ColumnDefault("false")
    @Builder.Default
    Boolean markLocked = false;

    @Column(name = "locked_at")
    LocalDateTime lockedAt;

    @Column(name = "locked_by")
    Long lockedById;

    public boolean isAdditional() {
        return this.additional;
    }

    public boolean getAdditional() {
        return this.additional;
    }
}
