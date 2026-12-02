package fa.training.courseservice.course_manager.dtos.requests;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class CalendarSaveAsNewRequest {
    @NotBlank(message = "History change (reason) is required when saving as a new version")
    String historyChange;

    LocalDate actualLearningStartDate;

    /** Tùy chọn tăng major version (ví dụ: 1.x -> 2.0) */
    @Builder.Default
    Boolean isMajor = false;

    @Valid
    @Builder.Default
    List<CalendarBlockUpdateRequest> blocks = new ArrayList<>();
}
