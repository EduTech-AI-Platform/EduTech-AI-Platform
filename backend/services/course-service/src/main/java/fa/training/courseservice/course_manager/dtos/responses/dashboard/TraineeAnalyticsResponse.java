package fa.training.courseservice.course_manager.dtos.responses.dashboard;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.FieldDefaults;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
public class TraineeAnalyticsResponse {
    @Builder.Default
    List<NameCountResponse> outcomeBreakdown = new ArrayList<>();

    @Builder.Default
    List<NameCountResponse> attendanceBreakdown = new ArrayList<>();

    @Builder.Default
    List<ClassCapacityCompareResponse> capacityComparisons = new ArrayList<>();
}

