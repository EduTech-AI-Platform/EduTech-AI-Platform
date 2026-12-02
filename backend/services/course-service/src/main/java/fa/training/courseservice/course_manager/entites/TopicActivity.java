package fa.training.courseservice.course_manager.entites;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.courseservice.base.dataio.exporter.annotation.ExportField;
import fa.training.courseservice.base.dataio.importer.annotation.ImportField;
import fa.training.courseservice.base.dataio.template.annotation.ImportEntity;
import fa.training.courseservice.init.annotation.ResourceMenu;
import fa.training.courseservice.init.annotation.ResourcePermission;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "topic_activities")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("topic_activity")
@ExportEntity(fileName = "topic_activities", sheetName = "Topic Activities")
@ResourcePermission("TOPIC_ACTIVITY")
@ResourceMenu(
        title = "Topic Activities",
        group = "Course Management",
        icon = "clipboard-list",
        url = "/topic-activities",
        order = 7,
        permission = "TOPIC_ACTIVITY_READ"
)
public class TopicActivity extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id", nullable = false)
    TopicSession session;

    @Column(name = "order_no", nullable = false)
    @ImportField(name = "Order No", required = true)
    @ExportField(name = "Order No")
    Integer orderNo;

    @Column(nullable = false, columnDefinition = "TEXT")
    @ImportField(name = "Content", required = true)
    @ExportField(name = "Content")
    String content;

    @Column(name = "learning_objectives", columnDefinition = "TEXT")
    @ImportField(name = "Learning Objectives")
    @ExportField(name = "Learning Objectives")
    String learningObjectives;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "delivery_type_id", nullable = false)
    DeliveryType deliveryType;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "training_format_id", nullable = false)
    TrainingFormat trainingFormat;

    @Column(name = "duration_minutes", nullable = false)
    @ImportField(name = "Duration Minutes", required = true)
    @ExportField(name = "Duration Minutes")
    Integer durationMinutes;

    @Column(name = "materials_note", columnDefinition = "TEXT")
    @ImportField(name = "Materials Note")
    @ExportField(name = "Materials Note")
    String materialsNote;
}
