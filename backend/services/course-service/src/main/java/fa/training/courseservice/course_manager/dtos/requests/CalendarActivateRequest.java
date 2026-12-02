package fa.training.courseservice.course_manager.dtos.requests;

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
public class CalendarActivateRequest {
    String note;
    String reason;
    @Builder.Default
    Boolean reflectToTrainees = true;
    Boolean acknowledgeStaleBase;
    Long expectedVersionLock;
    @Builder.Default
    List<ClassMilestoneRequest> milestones = new ArrayList<>();
}
