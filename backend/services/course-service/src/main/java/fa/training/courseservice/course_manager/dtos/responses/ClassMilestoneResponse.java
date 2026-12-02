package fa.training.courseservice.course_manager.dtos.responses;

import fa.training.courseservice.course_manager.enums.CheckpointType;
import fa.training.courseservice.course_manager.enums.MilestoneStatus;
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
public class ClassMilestoneResponse {
    Long id;
    String milestoneKey;
    String name;
    LocalDate startDate;
    LocalDate endDate;
    CheckpointType checkpointType;
    Boolean salaryPaid;
    Boolean baselined;
    Integer orderIndex;
    MilestoneStatus status;
    @Builder.Default
    List<ClassMilestoneTopicResponse> topics = new ArrayList<>();
}
