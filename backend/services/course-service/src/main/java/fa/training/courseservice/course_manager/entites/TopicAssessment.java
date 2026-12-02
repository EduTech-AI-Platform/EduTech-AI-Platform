package fa.training.courseservice.course_manager.entites;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.courseservice.base.dataio.exporter.annotation.ExportField;
import fa.training.courseservice.base.dataio.importer.annotation.ImportField;
import fa.training.courseservice.base.dataio.template.annotation.ImportEntity;
import fa.training.courseservice.init.annotation.ResourceMenu;
import fa.training.courseservice.init.annotation.ResourcePermission;
import jakarta.persistence.*;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.*;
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
        name = "topic_assessments",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_topic_assessment_topic_type", columnNames = {"topic_id", "assessment_type_id"})
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("topic_assessment")
@ExportEntity(fileName = "topic_assessments", sheetName = "Topic Assessments")
@ResourcePermission("TOPIC_ASSESSMENT")
@ResourceMenu(
        title = "Topic Assessments",
        group = "Course Management",
        icon = "clipboard-check",
        url = "/topic-assessments",
        order = 8,
        permission = "TOPIC_ASSESSMENT_READ"
)
public class TopicAssessment extends BaseEntity {

    @NotNull(message = "Topic is required")
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "topic_id", nullable = false)
    Topic topic;

    @NotNull(message = "Assessment type is required")
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assessment_type_id", nullable = false)
    AssessmentType assessmentType;

    @NotNull(message = "Quantity is required")
    @Min(value = 1, message = "Quantity must be at least 1")
    @Column(nullable = false)
    @ImportField(name = "Quantity", required = true)
    @ExportField(name = "Quantity")
    Integer quantity;

    @NotNull(message = "Weight percent is required")
    @Column(name = "weight_percent", nullable = false, precision = 5, scale = 2)
    @ImportField(name = "Weight Percent", required = true)
    @ExportField(name = "Weight Percent")
    BigDecimal weightPercent;

    @Column(columnDefinition = "TEXT")
    @ImportField(name = "Note")
    @ExportField(name = "Note")
    String note;

    @NotNull(message = "Order number is required")
    @Column(name = "order_no", nullable = false)
    @ImportField(name = "Order No", required = true)
    @ExportField(name = "Order No")
    Integer orderNo;
}
