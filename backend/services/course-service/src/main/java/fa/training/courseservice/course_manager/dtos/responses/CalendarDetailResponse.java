package fa.training.courseservice.course_manager.dtos.responses;

import fa.training.courseservice.course_manager.enums.CalendarStatus;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class CalendarDetailResponse {
    Long id;
    Long trainingClassId;
    String classCode;
    String className;
    String version;
    String calendarName;
    CalendarStatus status;
    String historyChange;
    LocalDate classStartDate;
    LocalDate actualLearningStartDate;
    LocalDate startDate;
    LocalDate endDate;
    Integer totalDays;
    Long baseVersionId;
    Long versionLock;
    LocalDateTime activatedAt;
    Long activatedBy;
    @Builder.Default
    List<CalendarBlockResponse> calendarBlocks = new ArrayList<>();
}
