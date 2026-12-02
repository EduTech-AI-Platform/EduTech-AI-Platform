package fa.training.courseservice.course_manager.dtos.requests;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.time.LocalDate;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class ClassOperatingInfoUpdateRequest {
    LocalDate actualEndDate;
    LocalDate earlyGraduatedDate;
    Double topicMarkWeight;
    Double disciplinePointWeight;
    Double bonusPointWeight;
    Double penaltyPointWeight;
    Boolean hasNoAllocationNeeds;
}
