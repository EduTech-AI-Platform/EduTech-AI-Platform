package fa.training.courseservice.course_manager.enums;

public enum ContributionType {
    ADMINISTRATION("Administration"),
    LECTURE("Lecture"),
    TEST_QUIZ("Test/Quiz"),
    ASSIGNMENT_LAB("Assignment/Lab"),
    CLASS_MEETING("Class Meeting"),
    MARK("Mark");

    private final String displayName;

    ContributionType(String displayName) {
        this.displayName = displayName;
    }

    public String getDisplayName() {
        return displayName;
    }
}
