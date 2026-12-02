package fa.training.userservice.usermanagement.reporting.controller;
import fa.training.userservice.usermanagement.reporting.dto.*;
import fa.training.userservice.usermanagement.reporting.service.UserReportQueryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.data.domain.Page;
import org.springframework.security.access.prepost.PreAuthorize;

@RestController @RequestMapping("/api/users/reports") @RequiredArgsConstructor
@PreAuthorize("hasAuthority('USER_REPORT_READ') and hasAuthority('USER_READ')")
public class UserReportController {
    private final UserReportQueryService queries;
    @GetMapping("/options") public UserReportOptionsDTO options() { return queries.options(); }
    @PostMapping("/preview")
    public Page<UserReportRowDTO> preview(@Valid @RequestBody UserReportCriteria criteria,
            @RequestParam(name = "page", defaultValue = "0") int page, @RequestParam(name = "size", defaultValue = "20") int size) {
        return queries.preview(criteria, page, size);
    }
    @PostMapping("/summary")
    public UserReportSummaryDTO summary(@Valid @RequestBody UserReportCriteria criteria) { return queries.summary(criteria); }
}
