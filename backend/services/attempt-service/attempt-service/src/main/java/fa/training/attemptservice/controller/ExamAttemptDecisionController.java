package fa.training.attemptservice.controller;

import fa.training.attemptservice.dto.request.ExamAttemptDecisionRequest;
import fa.training.attemptservice.dto.response.ExamAttemptDecisionResponse;
import fa.training.attemptservice.service.ExamAttemptDecisionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/attempts/{attemptId}/decisions")
public class ExamAttemptDecisionController {
    private final ExamAttemptDecisionService decisionService;

    @PostMapping
    public ResponseEntity<ExamAttemptDecisionResponse> create(
            @PathVariable Long attemptId,
            @Valid @RequestBody ExamAttemptDecisionRequest request,
            Authentication authentication
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(decisionService.create(attemptId, request, resolveUserId(authentication)));
    }

    private UUID resolveUserId(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new AccessDeniedException("Authentication is required to create a decision");
        }
        try {
            return UUID.fromString(authentication.getName());
        } catch (IllegalArgumentException ex) {
            throw new AccessDeniedException("Authenticated user ID must be a UUID");
        }
    }
}
