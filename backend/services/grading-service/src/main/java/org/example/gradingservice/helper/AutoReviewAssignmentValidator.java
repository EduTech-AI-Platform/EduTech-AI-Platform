package org.example.gradingservice.helper;

import jakarta.validation.Validator;
import org.example.gradingservice.enums.ReviewType;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.base.crud.validation.ValidationContext;
import org.example.gradingservice.dto.AutoReviewAssignmentRequest;
import org.springframework.stereotype.Component;
import java.time.Instant;

@Component
@RequiredArgsConstructor
public class AutoReviewAssignmentValidator {
    private final Validator validator;
    public void validate(AutoReviewAssignmentRequest request, ReviewType type) {
        ValidationContext errors = new ValidationContext();
        if (type == null) errors.add("type", "Review type is required");
        if (request == null) errors.add("request", "Automatic assignment request is required");
        else {
            validator.validate(request).forEach(item -> errors.add(item.getPropertyPath().toString(), item.getMessage()));
            if (type != ReviewType.PEER && Boolean.TRUE.equals(request.getAnonymous()))
                errors.add("anonymous", "Self-assessment does not support anonymous peer identities");
            if (request.getDueAt() != null && !request.getDueAt().isAfter(Instant.now())) errors.add("dueAt", "Deadline must be in the future");
        }
        errors.throwIfErrors();
    }
}
