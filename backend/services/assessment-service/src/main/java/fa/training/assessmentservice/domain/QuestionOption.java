package fa.training.assessmentservice.domain;

import fa.training.assessmentservice.base.crud.domain.BaseEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "question_options", uniqueConstraints = @UniqueConstraint(columnNames = {"revision_id", "order_index"}))
@Getter
@Setter
public class QuestionOption extends BaseEntity {
    @Version
    private Long lockVersion;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "revision_id", nullable = false)
    private QuestionRevision revision;
    @Column(nullable = false, length = 2000, updatable = false)
    private String content;
    @Column(nullable = false, updatable = false)
    private boolean correct;
    @Column(nullable = false, updatable = false)
    private int orderIndex;
}

