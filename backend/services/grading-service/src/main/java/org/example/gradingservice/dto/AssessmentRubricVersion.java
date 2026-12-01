package org.example.gradingservice.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.Getter;
import lombok.Setter;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Getter
@Setter
@JsonIgnoreProperties(ignoreUnknown = true)
public class AssessmentRubricVersion {
    private UUID id;
    private UUID rubricId;
    private Long tenantId;
    private Integer versionNumber;
    private List<Criterion> criteria;
    @Getter
    @Setter
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class Criterion {
        private UUID criterionId;
        private String name;
        private String description;
        private Integer displayOrder;
        private BigDecimal maxScore;
    }
}
