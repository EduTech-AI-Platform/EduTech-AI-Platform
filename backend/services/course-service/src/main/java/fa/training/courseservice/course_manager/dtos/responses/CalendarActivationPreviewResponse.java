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
public class CalendarActivationPreviewResponse {
    Long versionId;
    String versionName;
    Long classId;
    String classCode;
    String className;

    String version;
    Long versionLock;

    // Step 1: Milestones proposal
    @Builder.Default
    List<ClassMilestoneResponse> milestones = new ArrayList<>();

    // Step 2: Trainee Impact
    Integer totalTrainees;
    Integer activeTraineesCount;
    Integer lateJoinTraineesCount;
    Integer deferredTraineesCount;
    Integer droppedTraineesCount;

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @FieldDefaults(level = AccessLevel.PRIVATE)
    public static class TraineeImpactSummary {
        Integer totalTrainees;
        Integer activeTrainees;
        Integer lateJoinTrainees;
        Integer deferredTrainees;
        Integer droppedOutTrainees;
    }

    TraineeImpactSummary impactSummary;

    // Warnings and Stale Base flags
    Boolean isStaleBase;
    Boolean staleBase;
    Long currentActiveVersionId;
    String currentActiveVersionName;
    Boolean isClassCompleted;
    Boolean willRevertCompletedClass;

    @Builder.Default
    List<String> warnings = new ArrayList<>();
}
