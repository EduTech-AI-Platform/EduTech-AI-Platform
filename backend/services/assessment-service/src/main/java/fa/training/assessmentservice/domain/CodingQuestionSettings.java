package fa.training.assessmentservice.domain;

import fa.training.assessmentservice.base.crud.domain.BaseEntity;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OneToOne;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "coding_question_settings")
@Getter
@Setter
public class CodingQuestionSettings extends BaseEntity {
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "revision_id", nullable = false, unique = true)
    private QuestionRevision revision;

    @Column(name = "input_description", columnDefinition = "text")
    private String inputDescription;

    @Column(name = "output_description", columnDefinition = "text")
    private String outputDescription;

    @Column(columnDefinition = "text")
    private String constraints;

    @Column(name = "time_limit_ms", nullable = false)
    private Integer timeLimitMs = 2000;

    @Column(name = "memory_limit_mb", nullable = false)
    private Integer memoryLimitMb = 256;

    @Column(name = "network_access_allowed", nullable = false, columnDefinition = "boolean default false")
    private boolean networkAccessAllowed;

    @Column(name = "file_system_access_allowed", nullable = false, columnDefinition = "boolean default false")
    private boolean fileSystemAccessAllowed;

    @Column(name = "process_limit", nullable = false, columnDefinition = "integer default 1")
    private Integer processLimit = 1;

    @OneToMany(mappedBy = "settings", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("language ASC")
    private List<CodingLanguageTemplate> languages = new ArrayList<>();

    @OneToMany(mappedBy = "settings", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex ASC")
    private List<CodingTestCase> testCases = new ArrayList<>();
}
