package fa.training.userservice.init;

import fa.training.userservice.init.annotation.ResourceMenu;
import fa.training.userservice.init.annotation.ResourcePermission;

/**
 * Marker classes for Course Management resources so PermissionInitializer and
 * AutoMenuInitializer seed all Course Management permissions and sidebar menus into userdb.
 */
public final class CourseModuleRegistrations {

    private CourseModuleRegistrations() {}

    @ResourcePermission("ACADEMY_BRAND")
    @ResourceMenu(title = "Academy Brand", group = "Course Management", icon = "clipboard-list", url = "/academy-brand", order = 3, permission = "ACADEMY_BRAND_READ")
    public static class AcademyBrandMarker {}

    @ResourcePermission("ASSESSMENT_TYPE")
    @ResourceMenu(title = "Assessment Types", group = "Course Management", icon = "clipboard-list", url = "/assessment-types", order = 2, permission = "ASSESSMENT_TYPE_READ")
    public static class AssessmentTypeMarker {}

    @ResourcePermission("ATTENDANCE")
    public static class AttendanceMarker {}

    @ResourcePermission("CALENDAR")
    @ResourceMenu(title = "Calendars", group = "Course Management", icon = "calendar", url = "/calendars", order = 8, permission = "CALENDAR_READ")
    public static class CalendarMarker {}

    @ResourceMenu(title = "My Calendar", group = "Personal", icon = "calendar", url = "/my-calendar", order = 1, permission = "SCHEDULE_READ_SELF")
    public static class MyCalendarMenuMarker {}

    @ResourcePermission(value = "CLASS_ACTIVITY", actions = {"READ", "CREATE", "UPDATE", "DELETE", "EXPORT"})
    @ResourceMenu(title = "Class Activities", group = "Course Management", icon = "history", url = "/class-activities", order = 11, permission = "CLASS_ACTIVITY_READ")
    public static class ClassActivityMarker {}

    @ResourcePermission("MILESTONE")
    public static class MilestoneMarker {}

    @ResourcePermission("DELIVERY_TYPE")
    @ResourceMenu(title = "Delivery Types", group = "Course Management", icon = "clipboard-list", url = "/delivery-types", order = 4, permission = "DELIVERY_TYPE_READ")
    public static class DeliveryTypeMarker {}

    @ResourcePermission("ENROLLMENT")
    @ResourceMenu(title = "Enrollments", group = "Course Management", icon = "users", url = "/enrollments", order = 6, permission = "ENROLLMENT_READ")
    public static class EnrollmentMarker {}

    @ResourcePermission("HOLIDAY")
    @ResourceMenu(title = "Holidays", group = "Schedule Management", icon = "calendar-x", url = "/holidays", order = 2, permission = "HOLIDAY_READ")
    public static class HolidayMarker {}

    @ResourcePermission("SLOT_PATTERN")
    @ResourceMenu(title = "Slot Patterns", group = "Schedule Management", icon = "calendar-days", url = "/slot-patterns", order = 1, permission = "SLOT_PATTERN_READ")
    public static class SlotPatternMarker {}

    @ResourcePermission("SLOT_SECTION")
    public static class SlotSectionMarker {}

    @ResourcePermission("STAFF_ROLE")
    @ResourceMenu(title = "Staff Roles", group = "Course Management", icon = "user-check", url = "/staff-roles", order = 11, permission = "STAFF_ROLE_READ")
    public static class StaffRoleMarker {}

    @ResourcePermission("TECHNICAL_GROUP")
    @ResourceMenu(title = "Technical Groups", group = "Course Management", icon = "folder", url = "/technical-groups", order = 1, permission = "TECHNICAL_GROUP_READ")
    public static class TechnicalGroupMarker {}

    @ResourcePermission("TOPIC")
    @ResourceMenu(title = "Topics", group = "Course Management", icon = "book-open", url = "/topics", order = 6, permission = "TOPIC_READ")
    public static class TopicMarker {}

    @ResourcePermission("TOPIC_ACTIVITY")
    @ResourceMenu(title = "Topic Activities", group = "Course Management", icon = "clipboard-list", url = "/topic-activities", order = 7, permission = "TOPIC_ACTIVITY_READ")
    public static class TopicActivityMarker {}

    @ResourcePermission("TOPIC_ASSESSMENT")
    @ResourceMenu(title = "Topic Assessments", group = "Course Management", icon = "clipboard-check", url = "/topic-assessments", order = 8, permission = "TOPIC_ASSESSMENT_READ")
    public static class TopicAssessmentMarker {}

    @ResourcePermission("TOPIC_CHAPTER")
    @ResourceMenu(title = "Topic Chapter", group = "Course Management", icon = "book", url = "/topic-chapter", order = 4, permission = "TOPIC_CHAPTER_READ")
    public static class TopicChapterMarker {}

    @ResourcePermission("TOPIC_SESSION")
    @ResourceMenu(title = "Topic Session", group = "Course Management", icon = "calendar", url = "/topic-session", order = 5, permission = "TOPIC_SESSION_READ")
    public static class TopicSessionMarker {}

    @ResourcePermission("TRAINEE_MARK")
    public static class TraineeMarkMarker {}

    @ResourcePermission("TRAINEE_TYPE")
    @ResourceMenu(title = "Trainee Types", group = "Course Management", icon = "graduation-cap", url = "/trainee-types", order = 3, permission = "TRAINEE_TYPE_READ")
    public static class TraineeTypeMarker {}

    @ResourcePermission("TRAINING_CLASS")
    @ResourceMenu(title = "Classes", group = "Course Management", icon = "graduation-cap", url = "/classes", order = 10, permission = "TRAINING_CLASS_READ")
    public static class TrainingClassMarker {}

    @ResourcePermission("TRAINING_FORMAT")
    @ResourceMenu(title = "Training Formats", group = "Course Management", icon = "folder", url = "/training-formats", order = 1, permission = "TRAINING_FORMAT_READ")
    public static class TrainingFormatMarker {}

    @ResourcePermission("TRAINING_PROGRAM")
    @ResourceMenu(title = "Training Programs", group = "Course Management", icon = "graduation-cap", url = "/training-programs", order = 5, permission = "TRAINING_PROGRAM_READ")
    public static class TrainingProgramMarker {}

    @ResourcePermission("TRAINING_ROOM")
    @ResourceMenu(title = "Training Rooms", group = "Course Management", icon = "door-open", url = "/training-rooms", order = 7, permission = "TRAINING_ROOM_READ")
    public static class TrainingRoomMarker {}
}
