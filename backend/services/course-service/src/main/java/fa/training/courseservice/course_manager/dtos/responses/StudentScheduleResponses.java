package fa.training.courseservice.course_manager.dtos.responses;

import fa.training.courseservice.course_manager.enums.StudentScheduleStatus;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

/** Read models for a trainee's own published schedule. Never exposes calendar drafts or internal notes. */
public final class StudentScheduleResponses {
    private StudentScheduleResponses() {}

    public record ClassOption(Long id, String code, String name, boolean published) {}
    public record Classes(StudentScheduleStatus status, List<ClassOption> classes) {}
    public record Item(Long id, Long classId, String classCode, String className,
                       String topicTitle, String sessionName, String activityName,
                       LocalDate date, LocalTime fromTime, LocalTime toTime,
                       String venue, String picName, List<String> trainerNames, String trainingFormatName) {}
    public record Schedule(StudentScheduleStatus status, List<ClassOption> classes, List<Item> items) {}
    public record Next(Item item) {}
}
