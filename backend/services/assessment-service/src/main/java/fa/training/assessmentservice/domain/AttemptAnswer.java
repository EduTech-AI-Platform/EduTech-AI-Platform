package fa.training.assessmentservice.domain;

import fa.training.assessmentservice.base.crud.domain.BaseEntity;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

@Entity
@Getter
@Setter
@Table(name = "attempt_answers", uniqueConstraints = @UniqueConstraint(
        name = "uk_attempt_answer", columnNames = {"attempt_id", "assessment_question_id"}))
public class AttemptAnswer extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "attempt_id", nullable = false, updatable = false)
    private AssessmentAttempt attempt;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "assessment_question_id", nullable = false, updatable = false)
    private AssessmentQuestion assessmentQuestion;

    @Column(name = "text_answer", columnDefinition = "text")
    private String textAnswer;

    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "attempt_answer_options", joinColumns = @JoinColumn(name = "attempt_answer_id"))
    @Column(name = "option_id", nullable = false)
    private Set<UUID> selectedOptionIds = new HashSet<>();

    @Column(name = "saved_at", nullable = false)
    private Instant savedAt;
}
