package fa.training.assessmentservice.helper;

import fa.training.assessmentservice.base.crud.validation.ValidationContext;
import fa.training.assessmentservice.dto.RubricCriterionDTO;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;

@Component
public class RubricScoreValidator {
    public void validate(List<RubricCriterionDTO> criteria, ValidationContext errors) {
        if (criteria == null || criteria.isEmpty()) {
            errors.add("criteria", "At least one criterion is required for a scored rubric");
            return;
        }
        BigDecimal total = BigDecimal.ZERO;
        for (int index = 0; index < criteria.size(); index++) {
            RubricCriterionDTO criterion = criteria.get(index);
            BigDecimal maximum = criterion == null ? null : criterion.getMaxScore();
            if (maximum == null || maximum.signum() <= 0
                    || maximum.compareTo(BigDecimal.TEN) > 0 || maximum.scale() > 2) {
                errors.add("criteria[" + index + "].maxScore",
                        "Maximum score is required, must be positive, at most 10 and have at most 2 decimal places");
            } else {
                total = total.add(maximum);
            }
        }
        // compareTo tránh phân biệt 10, 10.0 và 10.00.
        if (total.compareTo(BigDecimal.TEN) != 0) {
            errors.add("criteria", "Sum of maximum scores must equal 10");
        }
    }
}
