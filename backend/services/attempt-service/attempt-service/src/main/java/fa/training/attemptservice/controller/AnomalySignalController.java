package fa.training.attemptservice.controller;

import fa.training.attemptservice.dto.response.AnomalySignalResponse;
import fa.training.attemptservice.dto.request.AnomalyNoteRequest;
import fa.training.attemptservice.dto.request.AnomalyReviewCompleteRequest;
import fa.training.attemptservice.dto.request.AnomalyReopenRequest;
import fa.training.attemptservice.service.AnomalySignalService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/anomaly-signals")
public class AnomalySignalController {
    private final AnomalySignalService anomalySignalService;

    @GetMapping
    public ResponseEntity<Page<AnomalySignalResponse>> getAll(
            Authentication authentication,
            @PageableDefault(size = 20, sort = "detectedAt", direction = org.springframework.data.domain.Sort.Direction.DESC)
            Pageable pageable
    ) {
        return ResponseEntity.ok(anomalySignalService.getAllVisible(resolveUserId(authentication), pageable));
    }

    @GetMapping("/{id}")
    public ResponseEntity<AnomalySignalResponse.Detail> getById(
            @PathVariable UUID id,
            Authentication authentication
    ) {
        return ResponseEntity.ok(anomalySignalService.getVisibleById(id, resolveUserId(authentication)));
    }

    @PostMapping("/{id}/start-review")
    public ResponseEntity<AnomalySignalResponse.Detail> startReview(
            @PathVariable UUID id,
            Authentication authentication
    ) {
        return ResponseEntity.ok(anomalySignalService.startReview(id, resolveUserId(authentication)));
    }

    @PostMapping("/{id}/notes")
    public ResponseEntity<AnomalySignalResponse.Detail> addNote(
            @PathVariable UUID id,
            @Valid @RequestBody AnomalyNoteRequest request,
            Authentication authentication
    ) {
        return ResponseEntity.ok(anomalySignalService.addNote(id, request.note(), resolveUserId(authentication)));
    }

    @PostMapping("/{id}/complete-review")
    public ResponseEntity<AnomalySignalResponse.Detail> completeReview(
            @PathVariable UUID id,
            @Valid @RequestBody AnomalyReviewCompleteRequest request,
            Authentication authentication
    ) {
        return ResponseEntity.ok(anomalySignalService.completeReview(
                id, request.result(), request.reason(), resolveUserId(authentication)));
    }

    @PostMapping("/{id}/reopen")
    public ResponseEntity<AnomalySignalResponse.Detail> reopen(
            @PathVariable UUID id,
            @Valid @RequestBody AnomalyReopenRequest request,
            Authentication authentication
    ) {
        return ResponseEntity.ok(anomalySignalService.reopen(id, request.reason(), resolveUserId(authentication)));
    }

    private UUID resolveUserId(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new AccessDeniedException("Authentication is required to view anomaly signals");
        }
        try {
            return UUID.fromString(authentication.getName());
        } catch (IllegalArgumentException ex) {
            throw new AccessDeniedException("Authenticated user ID must be a UUID");
        }
    }
}
