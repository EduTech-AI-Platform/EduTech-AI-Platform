package org.example.gradingservice.helper;

import org.example.gradingservice.dto.AssessmentRubricVersion;
import org.example.gradingservice.exception.ReviewIntegrationUnavailableException;
import org.springframework.stereotype.Component;
import java.math.BigDecimal;
import java.util.HashSet;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

@Component
public class AssessmentRubricValidator {
    public void validate(AssessmentRubricVersion version, Long tenantId, UUID rubricId, Integer number) {
        if (version == null || version.getId() == null || !Objects.equals(tenantId, version.getTenantId())
                || !Objects.equals(rubricId, version.getRubricId()) || !Objects.equals(number, version.getVersionNumber())
                || version.getCriteria() == null || version.getCriteria().isEmpty()) fail();
        BigDecimal total = BigDecimal.ZERO;
        Set<UUID> ids = new HashSet<>();
        Set<Integer> orders = new HashSet<>();
        for (AssessmentRubricVersion.Criterion criterion : version.getCriteria()) {
            if (criterion == null || criterion.getCriterionId() == null || !ids.add(criterion.getCriterionId())
                    || criterion.getName() == null || criterion.getName().isBlank() || criterion.getName().length() > 255
                    || (criterion.getDescription() != null && criterion.getDescription().length() > 2000)
                    || criterion.getDisplayOrder() == null || criterion.getDisplayOrder() < 1 || !orders.add(criterion.getDisplayOrder())
                    || criterion.getMaxScore() == null || criterion.getMaxScore().signum() <= 0
                    || criterion.getMaxScore().compareTo(BigDecimal.TEN) > 0 || criterion.getMaxScore().scale() > 2) fail();
            total = total.add(criterion.getMaxScore());
        }
        if (total.compareTo(BigDecimal.TEN) != 0) fail();
    }
    private void fail() {
        throw new ReviewIntegrationUnavailableException("Assessment rubric version is invalid or outside the assignment tenant");
    }
}
