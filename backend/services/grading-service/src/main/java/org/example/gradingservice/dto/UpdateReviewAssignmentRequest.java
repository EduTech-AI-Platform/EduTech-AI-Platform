package org.example.gradingservice.dto;

import com.fasterxml.jackson.annotation.JsonAnySetter;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import lombok.Getter;
import lombok.Setter;

@Getter
public class UpdateReviewAssignmentRequest {
    @Setter @NotNull @Min(0) private Long expectedVersion;
    private Instant dueAt;
    @JsonIgnore private boolean dueAtProvided;

    public void setDueAt(Instant dueAt) { this.dueAt = dueAt; this.dueAtProvided = true; }
    @JsonAnySetter public void rejectOtherFields(String name, Object value) {
        throw new IllegalArgumentException("Only dueAt and expectedVersion may be updated: " + name);
    }
}
