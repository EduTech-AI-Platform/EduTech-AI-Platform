package fa.training.assessmentservice.domain;

import fa.training.assessmentservice.base.crud.domain.BaseEntity;
import fa.training.assessmentservice.enums.QuestionEnums.CodingTestCaseVisibility;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "coding_test_cases")
@Getter
@Setter
public class CodingTestCase extends BaseEntity {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "settings_id", nullable = false)
    private CodingQuestionSettings settings;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private CodingTestCaseVisibility visibility;

    @Column(name = "input_data", columnDefinition = "text", nullable = false)
    private String inputData;

    @Column(name = "expected_output", columnDefinition = "text", nullable = false)
    private String expectedOutput;

    @Column(precision = 8, scale = 2, nullable = false)
    private BigDecimal points = BigDecimal.ONE;

    @Column(name = "order_index", nullable = false)
    private int orderIndex;
}
