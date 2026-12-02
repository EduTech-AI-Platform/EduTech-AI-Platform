package fa.training.courseservice.course_manager.dtos.responses;

import lombok.*;
import lombok.experimental.FieldDefaults;

import java.time.DayOfWeek;
import java.time.LocalDateTime;
import java.time.LocalTime;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class SlotSectionDetailResponse {
    Long id;
    Long slotPatternId;
    String slotPatternCode;
    String slotPatternName;
    DayOfWeek dayOfWeek;
    Integer sectionNo;
    LocalTime startTime;
    LocalTime endTime;
    /** Thời lượng tính bằng phút (computed). */
    Integer durationMinutes;
    Boolean isActive;
    LocalDateTime createdAt;
    LocalDateTime updatedAt;
}
