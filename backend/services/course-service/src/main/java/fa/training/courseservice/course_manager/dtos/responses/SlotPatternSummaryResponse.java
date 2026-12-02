package fa.training.courseservice.course_manager.dtos.responses;

import lombok.*;
import lombok.experimental.FieldDefaults;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class SlotPatternSummaryResponse {
    Long id;
    String code;
    String name;

    Long academyBrandId;
    String academyBrandCode;
    String academyBrandName;

    Long departmentId;
    String departmentCode;
    String departmentName;

    /** Chuỗi hiển thị dropdown: [Brand] [Dept] Name */
    String displayOption;

    Boolean isActive;
}
