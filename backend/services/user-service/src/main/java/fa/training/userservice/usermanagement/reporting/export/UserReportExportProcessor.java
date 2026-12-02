package fa.training.userservice.usermanagement.reporting.export;
import fa.training.userservice.usermanagement.reporting.config.UserReportProperties;
import fa.training.userservice.usermanagement.reporting.service.UserReportQueryService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

@Component @RequiredArgsConstructor @Slf4j
public class UserReportExportProcessor {
    private final UserReportExportJobService jobs;
    private final UserReportQueryService queries;
    private final UserReportExcelWriter writer;
    private final UserReportFileStore files;
    private final UserReportProperties properties;

    @Scheduled(fixedDelayString = "${app.usermanagement.reports.poll-ms:3000}")
    public void tick() {
        if (!properties.isWorkerEnabled()) return;
        jobs.maintenance();
        files.cleanOrphans();
        var claim = jobs.claim();
        if (claim == null) return;
        String key = claim.id() + "-" + claim.token() + ".xlsx";
        try {
            var snapshot = queries.snapshot(claim.actorId(), claim.request().criteria());
            if (!snapshot.fingerprint().equals(claim.fingerprint())) throw new AccessDeniedException("Report scope changed");
            writer.write(key, snapshot, claim.request());
            if (!jobs.complete(claim, snapshot, key)) files.delete(key);
        } catch (Exception ex) {
            try { files.delete(key); } catch (Exception cleanup) { log.warn("Report file cleanup failed for job {}", claim.id()); }
            jobs.failed(claim, ex);
            log.warn("Report export {} failed: {}", claim.id(), ex.getClass().getSimpleName());
        }
    }
}
