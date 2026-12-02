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
public class ClassAnalyticsResponse {
    @Builder.Default
    List<NameCountResponse> classesByStatus = new ArrayList<>();

    @Builder.Default
    List<NameCountResponse> classesByTechGroup = new ArrayList<>();

    @Builder.Default
    List<NameCountResponse> classesByBrand = new ArrayList<>();

    @Builder.Default
    List<NameCountResponse> classesByFormat = new ArrayList<>();

    @Builder.Default
    List<MonthlyClassTrendResponse> monthlyTrends = new ArrayList<>();
}

