package org.example.gradingservice.dto;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import org.example.gradingservice.enums.ReviewType;
@Getter @AllArgsConstructor
public class InstructorQueueItem {
    private UUID assignmentId;
    private String assessmentTitle;
    private ReviewType type;
    private ReviewProgress progress;
    private String approvalStatus;
}
