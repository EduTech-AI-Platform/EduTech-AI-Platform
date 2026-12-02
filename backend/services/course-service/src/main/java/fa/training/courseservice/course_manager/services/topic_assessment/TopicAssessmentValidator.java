package fa.training.courseservice.course_manager.services.topic_assessment;

import fa.training.courseservice.course_manager.dtos.requests.TopicAssessmentRequest;
import fa.training.courseservice.course_manager.entites.TopicAssessment;
import fa.training.courseservice.exception.BadRequestException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;

/**
 * Validator for Assessment Weights based on FAMS business rules:
 * - Weight is required (not null).
 * - Weight must be between 0 and 100.
 * - Total assessment weight of a Topic must equal 100.
 */
@Slf4j
@Component
public class TopicAssessmentValidator {

    public static final BigDecimal TARGET_WEIGHT = BigDecimal.valueOf(100);

    /**
     * Validates an individual assessment weight.
     *
     * @param weight the weight percent to validate
     * @throws BadRequestException if weight is null or outside [0, 100]
     */
    public void validateWeight(BigDecimal weight) {
        if (weight == null) {
            throw new BadRequestException("Assessment weight is required");
        }
        if (weight.compareTo(BigDecimal.ZERO) < 0 || weight.compareTo(TARGET_WEIGHT) > 0) {
            throw new BadRequestException("Assessment weight must be between 0 and 100");
        }
    }

    /**
     * Validates that total assessment weight equals 100.
     *
     * @param totalWeight the total weight sum to validate
     * @throws BadRequestException if total weight is null or != 100
     */
    public void validateTotalWeight(BigDecimal totalWeight) {
        if (totalWeight == null || totalWeight.compareTo(TARGET_WEIGHT) != 0) {
            throw new BadRequestException("Total assessment weight must equal 100");
        }
    }

    /**
     * Validates a list of assessment request components:
     * 1. If list is null or empty, throws "Total assessment weight must equal 100".
     * 2. Each component's weight is required and must be between 0 and 100.
     * 3. Total sum of weights must equal 100.
     *
     * @param components list of assessment requests
     * @throws BadRequestException if any weight is invalid or total != 100
     */
    public void validateAssessmentWeights(List<TopicAssessmentRequest> components) {
        if (components == null || components.isEmpty()) {
            throw new BadRequestException("Total assessment weight must equal 100");
        }

        BigDecimal totalWeight = BigDecimal.ZERO;
        for (TopicAssessmentRequest component : components) {
            BigDecimal weight = component != null ? component.getWeightPercent() : null;
            validateWeight(weight);
            totalWeight = totalWeight.add(weight);
        }

        if (totalWeight.compareTo(TARGET_WEIGHT) != 0) {
            throw new BadRequestException("Total assessment weight must equal 100");
        }
    }

    /**
     * Validates a list of assessment entities:
     * 1. If list is null or empty, throws "Total assessment weight must equal 100".
     * 2. Each component's weight is required and must be between 0 and 100.
     * 3. Total sum of weights must equal 100.
     *
     * @param components list of assessment entities
     * @throws BadRequestException if any weight is invalid or total != 100
     */
    public void validateEntityWeights(List<TopicAssessment> components) {
        if (components == null || components.isEmpty()) {
            throw new BadRequestException("Total assessment weight must equal 100");
        }

        BigDecimal totalWeight = BigDecimal.ZERO;
        for (TopicAssessment component : components) {
            BigDecimal weight = component != null ? component.getWeightPercent() : null;
            validateWeight(weight);
            totalWeight = totalWeight.add(weight);
        }

        if (totalWeight.compareTo(TARGET_WEIGHT) != 0) {
            throw new BadRequestException("Total assessment weight must equal 100");
        }
    }
}
