package fa.training.assessmentservice.domain;

import fa.training.assessmentservice.base.crud.domain.BaseEntity;
import fa.training.assessmentservice.enums.AssessmentStatus;
import fa.training.assessmentservice.enums.AssessmentType;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;
import lombok.experimental.SuperBuilder;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "assessments")
@FieldDefaults(level = AccessLevel.PRIVATE)
public class Assessment extends BaseEntity {

    @Column(name = "tenant_id")
    Long tenantId;

    @Column(nullable = false, length = 100)
    String title;
    @Column(length = 1000)
    String description;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "category_id", nullable = false)
    AssessmentCategory category;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    AssessmentType type;
    @Builder.Default
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "assessment_content_types", joinColumns = @JoinColumn(name = "assessment_id"))
    @Column(name = "content_type", nullable = false, length = 20)
    @Enumerated(EnumType.STRING)
    @OrderColumn(name = "type_order")
    List<AssessmentType> contentTypes = new ArrayList<>();
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    AssessmentStatus status;
    @Column(name = "duration_minutes", nullable = false)
    Integer durationMinutes;
    @Column(name = "question_count")
    Integer questionCount;
    @Column(name = "easy_count")
    Integer easyCount;
    @Column(name = "medium_count")
    Integer mediumCount;
    @Column(name = "hard_count")
    Integer hardCount;
    @Column(name = "max_attempts", nullable = false)
    Integer maxAttempts;
    @Column(name = "series_id")
    UUID seriesId;
    @Column(name = "version_number")
    Integer versionNumber;
    @Builder.Default
    @OneToMany(mappedBy = "assessment",
            cascade = CascadeType.ALL,
            orphanRemoval = true)
    List<AssessmentBank> banks = new ArrayList<>();

    @Builder.Default
    @OneToMany(mappedBy = "assessment", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex ASC")
    List<AssessmentQuestion> selectedQuestions = new ArrayList<>();

}
