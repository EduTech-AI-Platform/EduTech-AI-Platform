package fa.training.assessmentservice.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class RubricVersionDTO {

    private UUID id;
    private UUID rubricId;
    private Integer versionNumber;
    private String title;
    private String description;
    private LocalDateTime createdAt;
    private Long createdBy;
    private List<RubricCriterionDTO> criteria;
    private Long tenantId;
}
