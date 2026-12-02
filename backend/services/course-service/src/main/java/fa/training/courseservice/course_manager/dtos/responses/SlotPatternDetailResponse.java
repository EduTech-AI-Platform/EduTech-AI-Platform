package fa.training.courseservice.course_manager.dtos.responses;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.LocalDateTime;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class SlotPatternDetailResponse {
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

    /** Danh sách ca học trong mẫu này */
    List<SlotSectionDetailResponse> slotSections;

    Boolean isActive;
    LocalDateTime createdAt;
    LocalDateTime updatedAt;
    Long createdBy;
    Long updatedBy;
}
