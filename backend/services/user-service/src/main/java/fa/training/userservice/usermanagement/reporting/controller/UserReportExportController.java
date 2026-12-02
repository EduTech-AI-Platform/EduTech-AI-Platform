package fa.training.userservice.usermanagement.reporting.controller;
import fa.training.userservice.usermanagement.reporting.dto.*;
import fa.training.userservice.usermanagement.reporting.export.UserReportExportJobService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;

@RestController @RequestMapping("/api/users/reports/exports") @RequiredArgsConstructor
@PreAuthorize("hasAuthority('USER_REPORT_READ') and hasAuthority('USER_READ')")
public class UserReportExportController {
    private final UserReportExportJobService jobs;
    @PostMapping @ResponseStatus(HttpStatus.ACCEPTED)
    @PreAuthorize("hasAuthority('USER_REPORT_READ') and hasAuthority('USER_READ') and hasAuthority('USER_REPORT_EXPORT') and hasAuthority('USER_EXPORT')")
    public UserReportExportJobDTO create(@Valid @RequestBody UserReportExportRequest request,
            @RequestHeader("Idempotency-Key") String key) { return jobs.enqueue(request, key); }
    @GetMapping public List<UserReportExportJobDTO> history() { return jobs.history(); }
    @GetMapping("/{id}") public UserReportExportJobDTO details(@PathVariable("id") long id) { return jobs.details(id); }
    @GetMapping("/{id}/download")
    @PreAuthorize("hasAuthority('USER_REPORT_READ') and hasAuthority('USER_READ') and hasAuthority('USER_REPORT_EXPORT') and hasAuthority('USER_EXPORT')")
    public ResponseEntity<byte[]> download(@PathVariable("id") long id) {
        byte[] content = jobs.download(id);
        return ResponseEntity.ok().contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"user-report-" + id + ".xlsx\"")
                .header(HttpHeaders.CACHE_CONTROL, "no-store, private").header("X-Content-Type-Options", "nosniff").body(content);
    }
}
