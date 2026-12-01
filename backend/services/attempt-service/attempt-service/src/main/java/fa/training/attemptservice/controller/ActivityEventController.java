package fa.training.attemptservice.controller;

import fa.training.attemptservice.dto.request.ActivityEventRequest;
import fa.training.attemptservice.dto.response.ActivityEventResponse;
import fa.training.attemptservice.service.ActivityEventService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/monitoring/{monitoringId}/events")
public class ActivityEventController {

    private final ActivityEventService activityEventService;

    @PostMapping
    public ResponseEntity<ActivityEventResponse> ingest(
            @PathVariable UUID monitoringId,
            @Valid @RequestBody ActivityEventRequest request
    ) {
        return ResponseEntity.ok(activityEventService.ingest(monitoringId, request));
    }
}
