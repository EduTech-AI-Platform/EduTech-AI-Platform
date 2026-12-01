package fa.training.attemptservice.controller;

import fa.training.attemptservice.dto.request.MonitoringStartRequest;
import fa.training.attemptservice.dto.response.MonitoringStartResponse;
import fa.training.attemptservice.service.AttemptMonitoringService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/attempts/{attemptId}/monitoring")
public class AttemptMonitoringController {

    private final AttemptMonitoringService attemptMonitoringService;

    @PostMapping("/start")
    public ResponseEntity<MonitoringStartResponse> start(
            @PathVariable Long attemptId,
            @Valid @RequestBody MonitoringStartRequest request
    ) {
        return ResponseEntity.ok(attemptMonitoringService.start(attemptId, request));
    }
}
