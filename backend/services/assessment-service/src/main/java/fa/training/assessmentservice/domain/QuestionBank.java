package fa.training.assessmentservice.domain;

import fa.training.assessmentservice.base.crud.domain.BaseEntity;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import fa.training.assessmentservice.enums.QuestionBankStatus;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.Setter;

import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "question_banks")
@Getter
@Setter
public class QuestionBank extends BaseEntity {
    @Version
    private Long lockVersion;
    @ManyToMany
    @JoinTable(name = "question_bank_tags",
        joinColumns = @JoinColumn(name = "bank_id"),
        inverseJoinColumns = @JoinColumn(name = "tag_id"),
        uniqueConstraints = @UniqueConstraint(columnNames = {"bank_id", "tag_id"}))
    private Set<Tag> tags = new HashSet<>();
    @Column(nullable = false, length = 200)
    private String name;
    @Column(name = "normalized_name", nullable = false, length = 200)
    private String normalizedName;
    @Column(length = 2000)
    private String description;
    @Enumerated(EnumType.STRING)
    @Column(name = "question_type", nullable = false, length = 20, columnDefinition = "varchar(20) default 'QUIZ'")
    private QuestionType questionType = QuestionType.QUIZ;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "varchar(20) default 'DRAFT'")
    private QuestionBankStatus status = QuestionBankStatus.DRAFT;
    @Column(name = "is_shared", nullable = false)
    private boolean shared;
}

