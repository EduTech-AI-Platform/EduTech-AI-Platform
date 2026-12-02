package fa.training.courseservice.course_manager.dtos.responses;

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
public class TopicImportResponse {
    Long topicId;
    String code;
    String name;
    String version;
    String status;
    int chapterCount;
    int sessionCount;
    int activityCount;
    int assessmentCount;
    @Builder.Default
    List<String> warnings = new ArrayList<>();
}

