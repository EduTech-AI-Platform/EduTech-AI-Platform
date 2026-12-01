package fa.training.attemptservice.controller;

import fa.training.attemptservice.dto.response.MonitoringFinishResponse;
import fa.training.attemptservice.service.AttemptMonitoringService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/monitoring/{monitoringId}/finish")
public class MonitoringFinishController {

    private final AttemptMonitoringService monitoringService;

    @PostMapping
    public ResponseEntity<MonitoringFinishResponse> finish(
            @PathVariable UUID monitoringId
    ) {
        return ResponseEntity.ok(monitoringService.finish(monitoringId));
    }
}
