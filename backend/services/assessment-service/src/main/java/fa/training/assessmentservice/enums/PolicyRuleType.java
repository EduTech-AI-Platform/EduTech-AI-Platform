package fa.training.assessmentservice.enums;

public enum PolicyRuleType {
    ATTEMPT_LIMIT,
    RANDOMIZE_QUESTIONS,
    RANDOMIZE_OPTIONS,
    SCORING,
    LATE_ENTRY,
    REQUIRE_FULLSCREEN,
    // Retained for reading and assigning historical versions; new configurations reject this rule.
    MONITOR_TAB_SWITCH,
    HANDLE_VIOLATION,
    SCORE_VISIBILITY,
    ANSWER_VISIBILITY
}
