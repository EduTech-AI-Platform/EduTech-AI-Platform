package fa.training.assessmentservice.domain;

import fa.training.assessmentservice.base.crud.domain.BaseEntity;
import fa.training.assessmentservice.enums.QuestionEnums.EssaySubmissionMode;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.util.LinkedHashSet;
import java.util.Set;

@Entity
@Table(name = "essay_question_settings")
@Getter
@Setter
public class EssayQuestionSettings extends BaseEntity {
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "revision_id", nullable = false, unique = true)
    private QuestionRevision revision;

    @ElementCollection
    @CollectionTable(name = "essay_submission_modes", joinColumns = @JoinColumn(name = "settings_id"))
    @Column(name = "mode", nullable = false)
    @Enumerated(EnumType.STRING)
    private Set<EssaySubmissionMode> allowedSubmissionModes = new LinkedHashSet<>();

    @ElementCollection
    @CollectionTable(name = "essay_allowed_file_extensions", joinColumns = @JoinColumn(name = "settings_id"))
    @Column(name = "extension", nullable = false, length = 20)
    private Set<String> allowedFileExtensions = new LinkedHashSet<>();

    @Column(name = "max_file_size_bytes")
    private Long maxFileSizeBytes;
}
