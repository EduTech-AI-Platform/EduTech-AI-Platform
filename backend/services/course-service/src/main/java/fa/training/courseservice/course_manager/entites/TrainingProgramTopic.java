package fa.training.courseservice.course_manager.entites;

import org.hibernate.annotations.ColumnDefault;

import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;

@Entity
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Table(
        name = "training_program_topics",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_program_topic", columnNames = {"training_program_id", "topic_id"})
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TrainingProgramTopic {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;

    @Column(name = "is_active", nullable = false)
    @ColumnDefault("true")
    @Builder.Default
    Boolean isActive = true;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "training_program_id", nullable = false)
    TrainingProgram trainingProgram;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "topic_id", nullable = false)
    Topic topic;

    @Column(nullable = false)
    @Builder.Default
    Integer displayOrder = 0;
}
