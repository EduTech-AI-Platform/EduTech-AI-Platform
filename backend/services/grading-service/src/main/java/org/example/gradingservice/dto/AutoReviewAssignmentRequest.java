package org.example.gradingservice.dto;

import com.fasterxml.jackson.annotation.JsonAnySetter;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;
import java.time.Instant;
import java.util.UUID;

@Getter
@Setter
public class AutoReviewAssignmentRequest {
    @NotNull private UUID assessmentId;
    @NotNull private UUID rubricId;
    @NotNull @Min(1) private Integer versionNumber;
    private Instant dueAt;
    @NotNull private Boolean anonymous = false;

    @JsonAnySetter
    public void rejectManualFields(String name, Object value) {
        throw new IllegalArgumentException("Automatic assignment does not accept field: " + name);
    }
}
