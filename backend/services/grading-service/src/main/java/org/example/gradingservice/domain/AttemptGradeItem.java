package org.example.gradingservice.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.example.gradingservice.base.crud.domain.BaseEntity;
import org.example.gradingservice.enums.GradeItemStatus;
import org.example.gradingservice.enums.GradedQuestionKind;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Getter
@Setter
@NoArgsConstructor
@Table(name = "attempt_grade_items", uniqueConstraints = @UniqueConstraint(
        name = "uk_grade_item_question", columnNames = {"grade_id", "assessment_question_id"}))
public class AttemptGradeItem extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "grade_id", nullable = false, updatable = false)
    private AttemptGrade grade;

    @Column(name = "assessment_question_id", nullable = false, updatable = false)
    private UUID assessmentQuestionId;

    @Column(name = "order_index", nullable = false, updatable = false)
    private int orderIndex;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false, length = 20)
    private GradedQuestionKind kind;

    @Column(name = "revision_number", nullable = false, updatable = false)
    private int revisionNumber;

    @Column(nullable = false, updatable = false, precision = 8, scale = 2)
    private BigDecimal points;

    @Column(updatable = false, precision = 8, scale = 2)
    private BigDecimal awarded;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false, length = 20)
    private GradeItemStatus status;

    @Column(name = "correct_option_ids", updatable = false, length = 4000)
    private String correctOptionIds;

    @Column(name = "selected_option_ids", updatable = false, length = 4000)
    private String selectedOptionIds;

    @Column(name = "text_answer", updatable = false, length = 100000)
    private String textAnswer;

    @Column(name = "correct_text", updatable = false, length = 2000)
    private String correctText;
}
