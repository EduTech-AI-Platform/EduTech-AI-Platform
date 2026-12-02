package fa.training.courseservice.course_manager.dtos.requests;

import jakarta.validation.Valid;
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
public class CalendarSaveDraftRequest {
    LocalDate actualLearningStartDate;
    Long expectedVersionLock;
    @Valid
    @Builder.Default
    List<CalendarBlockUpdateRequest> blocks = new ArrayList<>();
}
