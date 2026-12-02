package fa.training.courseservice.course_manager.entites;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.course_manager.enums.ClassActivityType;
import fa.training.courseservice.course_manager.enums.ClassActivityAction;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.SuperBuilder;
import org.hibernate.annotations.Check;
import lombok.experimental.FieldDefaults;
import fa.training.courseservice.init.annotation.ResourceMenu;
import fa.training.courseservice.init.annotation.ResourcePermission;
import fa.training.courseservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.courseservice.base.dataio.exporter.annotation.ExportField;

@Entity
@Getter @Setter @SuperBuilder @NoArgsConstructor @AllArgsConstructor
@Table(name = "class_activities", indexes = {
    @Index(name = "idx_ca_class_created", columnList = "training_class_id,created_at,id"),
    @Index(name = "idx_ca_class_type_created", columnList = "training_class_id,type,created_at,id")
})
@Check(constraints = "(type = 'COMMENT' and actor_id is not null and action is null and char_length(content) <= 2000) or (type = 'HISTORY' and action is not null)")
@FieldDefaults(level = AccessLevel.PRIVATE)
@ResourcePermission(value = "CLASS_ACTIVITY", actions = {"READ", "CREATE", "UPDATE", "DELETE", "EXPORT"})
@ResourceMenu(title = "Class Activities", group = "Course Management", icon = "history",
        url = "/class-activities", order = 11, permission = "CLASS_ACTIVITY_READ")
@ExportEntity(fileName = "class_activities", sheetName = "Class Activities")
public class ClassActivity extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "training_class_id", nullable = false, updatable = false)
    @ExportField(name = "Class", relation = true, path = "code")
    TrainingClass trainingClass;

    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20, updatable = false)
    @ExportField(name = "Type")
    ClassActivityType type;

    @Column(name = "actor_id", updatable = false)
    Long actorId;

    @Column(name = "actor_display_name", nullable = false, length = 255, updatable = false)
    @ExportField(name = "Performed By")
    String actorDisplayName;

    @Column(nullable = false, columnDefinition = "TEXT")
    @ExportField(name = "Content")
    String content;

    @Enumerated(EnumType.STRING) @Column(length = 50, updatable = false)
    @ExportField(name = "Action")
    ClassActivityAction action;

    @Column(columnDefinition = "TEXT", updatable = false)
    @ExportField(name = "Reason")
    String reason;
}
