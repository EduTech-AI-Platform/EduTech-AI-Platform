package fa.training.assessmentservice.helper;

import fa.training.assessmentservice.base.crud.validation.ValidationContext;
import fa.training.assessmentservice.dto.RubricCriterionDTO;
import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.util.Collections;
import java.util.List;
import static org.assertj.core.api.Assertions.assertThat;

class RubricScoreValidatorTest {
    private final RubricScoreValidator validator = new RubricScoreValidator();

    @Test
    void acceptsDistributedTenPointMaximum() {
        ValidationContext errors = new ValidationContext();
        validator.validate(List.of(criterion("4"), criterion("3.25"), criterion("2.75")), errors);
        assertThat(errors.hasErrors()).isFalse();
    }

    @Test
    void rejectsMissingInvalidAndNonTenPointMaximums() {
        for (String invalid : new String[]{null, "0", "-1", "9", "11", "10.001"}) {
            ValidationContext errors = new ValidationContext();
            validator.validate(List.of(criterion(invalid)), errors);
            assertThat(errors.hasErrors()).as("maximum %s", invalid).isTrue();
        }
    }

    @Test
    void rejectsNullEmptyOrNullItemLists() {
        for (List<RubricCriterionDTO> invalid : java.util.Arrays.asList(
                null, List.<RubricCriterionDTO>of(), Collections.<RubricCriterionDTO>singletonList(null))) {
            ValidationContext errors = new ValidationContext();
            validator.validate(invalid, errors);
            assertThat(errors.hasErrors()).isTrue();
        }
    }

    private RubricCriterionDTO criterion(String maximum) {
        RubricCriterionDTO criterion = new RubricCriterionDTO();
        criterion.setName("OOP");
        criterion.setMaxScore(maximum == null ? null : new BigDecimal(maximum));
        return criterion;
    }
}
