package fa.training.assessmentservice.domain;

import fa.training.assessmentservice.base.crud.domain.BaseEntity;
import fa.training.assessmentservice.enums.QuestionEnums.CodingLanguage;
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
import lombok.Setter;

@Entity
@Table(name = "coding_language_templates", uniqueConstraints =
        @UniqueConstraint(columnNames = {"settings_id", "language"}))
@Getter
@Setter
public class CodingLanguageTemplate extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "settings_id", nullable = false)
    private CodingQuestionSettings settings;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private CodingLanguage language;

    @Column(name = "starter_code", columnDefinition = "text", nullable = false)
    private String starterCode = "";
}
