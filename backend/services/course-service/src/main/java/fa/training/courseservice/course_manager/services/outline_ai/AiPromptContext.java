package fa.training.courseservice.course_manager.services.outline_ai;

import fa.training.courseservice.course_manager.entites.DeliveryType;
import fa.training.courseservice.course_manager.entites.TopicAssessment;
import fa.training.courseservice.course_manager.entites.TrainingFormat;
import lombok.*;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AiPromptContext {
    private Long topicId;
    private String topicCode;
    private String topicName;
    private String technicalGroup;
    private String topicDescription;
    private Integer targetTotalMinutes;
    private String specialRequest;
    private String existingOutlineSummary;

    @Builder.Default
    private List<TopicAssessment> assessments = new ArrayList<>();

    @Builder.Default
    private List<DeliveryType> allowedDeliveryTypes = new ArrayList<>();

    @Builder.Default
    private List<TrainingFormat> allowedTrainingFormats = new ArrayList<>();

    private int minChapters;
    private int maxChapters;
    private int maxSessions;
    private int maxActivities;
    private int minMinutes;
    private int maxMinutes;
}

