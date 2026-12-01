package fa.training.reportingservice;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import java.time.Instant;
import java.util.Map;

@RestController @RequestMapping("/api/v1/reports")
public class ReportingController {
    @GetMapping("/health")
    public Map<String, Object> health() { return Map.of("service", "reporting-service", "status", "ready", "generatedAt", Instant.now()); }
}
