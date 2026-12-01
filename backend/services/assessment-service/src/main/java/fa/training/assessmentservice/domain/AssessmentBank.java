package fa.training.assessmentservice.domain;

import fa.training.assessmentservice.base.crud.domain.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.NotFound;
import org.hibernate.annotations.NotFoundAction;

import java.util.UUID;

@Entity
@Table(name = "assessment_banks", uniqueConstraints =
        @UniqueConstraint(columnNames = {"assessment_id", "bank_id"}))
@Getter
@Setter
public class AssessmentBank extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "assessment_id", nullable = false)
    Assessment assessment;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "bank_id", nullable = false)
    @NotFound(action = NotFoundAction.IGNORE)
    QuestionBank bank;

    @Column(name = "bank_id", insertable = false, updatable = false)
    UUID bankId;

    @Column(name = "question_count", nullable = false)
    Integer questionCount;

    @Column(name = "easy_count", nullable = false)
    Integer easyCount;

    @Column(name = "medium_count", nullable = false)
    Integer mediumCount;

    @Column(name = "hard_count", nullable = false)
    Integer hardCount;
}
