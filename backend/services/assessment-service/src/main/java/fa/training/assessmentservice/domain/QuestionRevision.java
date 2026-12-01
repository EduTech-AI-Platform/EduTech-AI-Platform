package fa.training.assessmentservice.domain;

import fa.training.assessmentservice.base.crud.domain.BaseEntity;
import fa.training.assessmentservice.enums.QuestionEnums.Difficulty;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.enums.QuestionEnums.QuizType;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OneToOne;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "question_revisions", uniqueConstraints = @UniqueConstraint(columnNames = {"question_id", "revision_number"}))
@Getter
@Setter
public class QuestionRevision extends BaseEntity {
    @Version
    private Long lockVersion;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "question_id", nullable = false)
    private Question question;
    @Column(nullable = false, updatable = false)
    private int revisionNumber;
    @Column(nullable = false, length = 10000, updatable = false)
    private String content;
    @Column(nullable = false, columnDefinition = "text", updatable = false)
    private String searchText;
    @Column(name = "content_format", length = 20, updatable = false)
    private String contentFormat;
    @Enumerated(EnumType.STRING)
    @Column(updatable = false)
    private QuestionType type;
    @Enumerated(EnumType.STRING)
    @Column(updatable = false)
    private Difficulty difficulty;
    @Column(length = 10000, updatable = false)
    private String explanation;
    @Column(length = 2000, updatable = false)
    private String answer;
    @Enumerated(EnumType.STRING)
    @Column(updatable = false)
    private QuizType quizType;
    @Column(nullable = false, precision = 8, scale = 2, updatable = false)
    private BigDecimal points;
    @Column(updatable = false)
    private Integer estimatedDurationSeconds;
    @Column(updatable = false)
    private Integer minWords;
    @Column(updatable = false)
    private Integer maxWords;
    @Column(updatable = false)
    private UUID rubricId;
    @OneToMany(mappedBy = "revision", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex ASC")
    private List<QuestionOption> options = new ArrayList<>();

    @OneToOne(mappedBy = "revision", cascade = CascadeType.ALL, orphanRemoval = true)
    private EssayQuestionSettings essaySettings;

    @OneToOne(mappedBy = "revision", cascade = CascadeType.ALL, orphanRemoval = true)
    private CodingQuestionSettings codingSettings;
}
