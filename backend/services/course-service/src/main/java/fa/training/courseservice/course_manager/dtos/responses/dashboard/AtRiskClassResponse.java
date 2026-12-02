package fa.training.courseservice.course_manager.dtos.responses.dashboard;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class AtRiskClassResponse {
    Long id;
    String code;
    String name;
    String riskType;
    String riskReason;
    Double attendanceRate;
    Double dropoutRate;
}

