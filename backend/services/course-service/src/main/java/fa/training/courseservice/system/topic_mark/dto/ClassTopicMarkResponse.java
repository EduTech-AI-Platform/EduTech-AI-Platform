package fa.training.courseservice.system.topic_mark.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "Gradebook response for one class-topic: assessment scheme columns + per-trainee rows")
public class ClassTopicMarkResponse {

    @Schema(description = "Class ID")
    private Long classId;

    @Schema(description = "Topic ID selected")
    private Long topicId;

    @Schema(description = "Topic code, e.g. L2_JA_ORM")
    private String topicCode;

    @Schema(description = "Topic name")
    private String topicName;

    @Schema(description = "Passing score threshold for topic (defaults to 6.0)")
    private BigDecimal passingScore;

    @Schema(description = "Ordered column definitions derived from TopicAssessment scheme")
    private List<AssessmentColumnResponse> columns;

    @Schema(description = "One row per enrolled trainee")
    private List<TraineeMarkRowResponse> rows;


    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @Schema(description = "One assessment component column (may expand into multiple slot sub-columns)")
    public static class AssessmentColumnResponse {

        @Schema(description = "Topic assessment ID")
        private Long topicAssessmentId;

        @Schema(description = "Assessment type code, e.g. QUIZ")
        private String typeCode;

        @Schema(description = "Assessment type name, e.g. Quiz")
        private String typeName;

        @Schema(description = "Weight percent in Total Topic GPA", example = "10.0")
        private BigDecimal weightPercent;

        @Schema(description = "Number of slots (attempts), e.g. 2 → Quiz_1, Quiz_2")
        private Integer quantity;

        @Schema(description = "Display order")
        private Integer orderNo;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @Schema(description = "One trainee row in the Topic Mark table")
    public static class TraineeMarkRowResponse {

        @Schema(description = "Enrollment ID")
        private Long enrollmentId;

        @Schema(description = "Trainee (user) ID")
        private Long traineeId;

        @Schema(description = "Full name")
        private String fullName;

        @Schema(description = "Personal email")
        private String personalEmail;

        @Schema(description = "FPT account code, e.g. HungPLT1")
        private String fptAccount;

        @Schema(description = "Enrollment status: ACTIVE, DROPPED_OUT, PASSED, FAILED, DEFERRED")
        private String status;

        @Schema(description = "Enrollment status: ACTIVE, DROPPED_OUT, PASSED, FAILED, DEFERRED")
        private String enrollmentStatus;

        @Schema(description = "True if marks for this trainee can be edited in this class")
        private Boolean editable;

        @Schema(description = "Map of component-slot key → score, e.g. QUIZ_1 -> 8.50")
        private Map<String, BigDecimal> componentScores;

        @Schema(description = "Map of assessment typeCode -> average score, e.g. QUIZ -> 8.50")
        private Map<String, BigDecimal> groupAverages;

        @Schema(description = "Weighted Total Topic GPA (null if any graded component is missing scores)", nullable = true)
        private BigDecimal totalTopicGpa;

        @Schema(description = "Final Practice Comment text", nullable = true)
        private String finalPracticeComment;

        @Schema(description = "True when totalTopicGpa != null and totalTopicGpa >= passingScore")
        private Boolean passed;

        @Schema(description = "True when totalTopicGpa != null and totalTopicGpa < passingScore")
        private Boolean isGpaFailure;
    }
}
