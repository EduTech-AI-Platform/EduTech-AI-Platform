package fa.training.courseservice.course_manager.entites;

import org.hibernate.annotations.SQLRestriction;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.base.dataio.exporter.annotation.ExportEntity;
import fa.training.courseservice.base.dataio.exporter.annotation.ExportField;
import fa.training.courseservice.base.dataio.importer.annotation.ImportField;
import fa.training.courseservice.base.dataio.template.annotation.ImportEntity;
import fa.training.courseservice.course_manager.enums.TopicStatus;
import fa.training.courseservice.init.annotation.ResourceMenu;
import fa.training.courseservice.init.annotation.ResourcePermission;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(
        name = "topics",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_topic_code_version", columnNames = {"code", "version"})
        }
)
@FieldDefaults(level = AccessLevel.PRIVATE)
@ImportEntity("topic")
@ExportEntity(fileName = "topic", sheetName = "Topic")
@ResourcePermission("TOPIC")
@ResourceMenu(
        title = "Topics",
        group = "Course Management",
        icon = "book-open",
        url = "/topics",
        order = 6,
        permission = "TOPIC_READ"
)
public class Topic extends BaseEntity {

    @Column(nullable = false, length = 50)
    @ImportField(name = "Code", required = true)
    @ExportField(name = "Code")
    String code;

    @Column(nullable = false, length = 20)
    @ImportField(name = "Version", required = true)
    @ExportField(name = "Version")
    String version;

    @Column(nullable = false, length = 255)
    @ImportField(name = "Name", required = true)
    @ExportField(name = "Name")
    String name;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "technical_group_id", nullable = false)
    TechnicalGroup technicalGroup;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    TopicStatus status = TopicStatus.DRAFT;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "source_topic_id")
    Topic sourceTopic;

    // --- Content Description (Syllabus) ---
    @Column(columnDefinition = "TEXT")
    String trainingAudience;

    @Column(columnDefinition = "TEXT")
    String courseObjectives;

    @Column(columnDefinition = "TEXT")
    String topicOutline;

    @Column(columnDefinition = "TEXT")
    String textbook;

    @Column(columnDefinition = "TEXT")
    String referenceMaterials;

    @Column(columnDefinition = "TEXT")
    String technicalRequirements;

    // --- Pass Criteria & Retake ---
    @Column(precision = 4, scale = 2)
    BigDecimal passingScore;

    @Column(columnDefinition = "TEXT")
    String passCriteriaNote;

    Integer maxRetakeCount;

    @Column(precision = 4, scale = 2)
    BigDecimal retakeScoreCap;

    // --- Principles ---
    @Column(columnDefinition = "TEXT")
    String traineePrinciples;

    @Column(columnDefinition = "TEXT")
    String trainerPrinciples;

    @Column(columnDefinition = "TEXT")
    String trainingPrinciples;

    @Column(columnDefinition = "TEXT")
    String markingPrinciples;

    @Column(columnDefinition = "TEXT")
    String waiverCriteria;

    @Column(columnDefinition = "TEXT")
    String otherPrinciples;

    // --- Assessments ---
    @Builder.Default
    @SQLRestriction("is_active = true")
    @OneToMany(mappedBy = "topic", cascade = CascadeType.ALL, orphanRemoval = false)
    List<TopicAssessment> topicAssessments = new ArrayList<>();
}
