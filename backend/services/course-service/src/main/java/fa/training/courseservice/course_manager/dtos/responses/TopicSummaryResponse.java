package fa.training.courseservice.course_manager.dtos.responses;

import fa.training.courseservice.course_manager.enums.TopicStatus;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TopicSummaryResponse {
    Long id;
    String code;
    String version;
    String name;
    Long technicalGroupId;
    String technicalGroupCode;
    String technicalGroupName;
    TopicStatus status;
    BigDecimal passingScore;
    Boolean isActive;
    LocalDateTime updatedAt;
    Long updatedBy;
}
