package fa.training.userservice.usermanagement.reporting.export;

import fa.training.userservice.exception.*;
import fa.training.userservice.usermanagement.audit.*;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import fa.training.userservice.usermanagement.reporting.config.UserReportProperties;
import fa.training.userservice.usermanagement.reporting.dto.*;
import fa.training.userservice.usermanagement.reporting.query.UserReportSpecification;
import fa.training.userservice.usermanagement.reporting.service.*;
import fa.training.userservice.usermanagement.reporting.service.UserReportQueryService.Snapshot;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.*;
import static fa.training.userservice.usermanagement.reporting.export.UserReportExportJob.State.*;

@Service @RequiredArgsConstructor @Transactional
public class UserReportExportJobService {
    private final UserReportExportJobRepository jobs;
    private final UserReportAuthorizationService authorization;
    private final UserReportQueryService queries;
    private final UserReportSpecification specifications;
    private final UserReportProperties properties;
    private final UserReportFileStore files;
    private final UserRepository users;
    private final AuditRepository audits;
    private final ObjectMapper json;

    public UserReportExportJobDTO enqueue(UserReportExportRequest request, String key) {
        long actor = authorization.currentActorId();
        var access = authorization.resolve(actor, true);
        specifications.visibleDepartments(request.criteria(), access);
        if (key == null || !key.matches("[A-Za-z0-9-]{16,80}")) throw new BadRequestException("A valid Idempotency-Key is required");
        users.lockForSessionChange(actor).orElseThrow(() -> new AccessDeniedException("Account unavailable"));
        String payload = write(request);
        var old = jobs.findByActorIdAndRequestKey(actor, key);
        if (old.isPresent()) {
            if (!old.get().getRequestJson().equals(payload)) throw new BadRequestException("Idempotency key belongs to different conditions");
            return dto(old.get());
        }
        if (jobs.countByActorIdAndStateIn(actor, List.of(QUEUED, PROCESSING)) >= properties.getMaxPendingPerUser())
            throw new BadRequestException("Too many pending exports. Wait for an existing export to finish.");
        var job = new UserReportExportJob();
        job.setActorId(actor); job.setRequestKey(key); job.setRequestJson(payload); job.setScopeFingerprint(access.fingerprint());
        jobs.saveAndFlush(job);
        audit(job, access.email(), "USER_REPORT_EXPORT_REQUESTED", "Export queued");
        return dto(job);
    }

    @Transactional(readOnly = true)
    public List<UserReportExportJobDTO> history() {
        long actor = authorization.currentActorId(); authorization.resolve(actor, false);
        return jobs.findTop50ByActorIdOrderByCreatedAtDesc(actor).stream().map(this::dto).toList();
    }

    @Transactional(readOnly = true)
    public UserReportExportJobDTO details(long id) {
        long actor = authorization.currentActorId(); authorization.resolve(actor, false);
        return dto(owned(id, actor));
    }

    public byte[] download(long id) {
        long actor = authorization.currentActorId();
        var access = authorization.resolve(actor, true);
        var job = owned(id, actor);
        if (job.getState() != READY || job.getExpiresAt() == null || !job.getExpiresAt().isAfter(Instant.now()))
            throw new BadRequestException("Report is not ready or has expired. Generate a new export.");
        queries.validateDownload(actor, request(job).criteria(), job.getScopeFingerprint(), readIds(job.getRowIdsJson()));
        byte[] content = files.read(job.getFileKey());
        audit(job, access.email(), "USER_REPORT_DOWNLOAD_REQUESTED", "Authorized file response prepared");
        return content;
    }

    public Claim claim() {
        var pending = jobs.findByStateAndNextAttemptAtLessThanEqualOrderByIdAsc(QUEUED, Instant.now(), PageRequest.of(0, 1));
        if (pending.isEmpty()) return null;
        var job = pending.get(0);
        job.setState(PROCESSING); job.setAttempts(job.getAttempts() + 1);
        job.setLeaseToken(UUID.randomUUID().toString()); job.setLeaseUntil(Instant.now().plusSeconds(properties.getLeaseSeconds()));
        return new Claim(job.getId(), job.getActorId(), job.getLeaseToken(), request(job), job.getScopeFingerprint());
    }

    public boolean complete(Claim claim, Snapshot snapshot, String fileKey) {
        var job = jobs.lockById(claim.id()).orElseThrow();
        if (job.getState() != PROCESSING || !claim.token().equals(job.getLeaseToken()) || !job.getLeaseUntil().isAfter(Instant.now())) return false;
        var access = authorization.resolve(job.getActorId(), true);
        if (!access.fingerprint().equals(claim.fingerprint())) throw new AccessDeniedException("Scope changed during export");
        job.setState(READY); job.setFileKey(fileKey); job.setRowCount(snapshot.rows().size());
        job.setRowIdsJson(write(snapshot.rows().stream().map(UserReportRowDTO::id).toList()));
        job.setGeneratedAt(snapshot.summary().generatedAt()); job.setExpiresAt(Instant.now().plusSeconds(properties.getTtlSeconds()));
        job.setError(null); job.setLeaseUntil(null);
        audit(job, access.email(), "USER_REPORT_EXPORT_READY", "Export generated");
        return true;
    }

    public void failed(Claim claim, Exception failure) {
        var job = jobs.lockById(claim.id()).orElseThrow();
        if (job.getState() != PROCESSING || !claim.token().equals(job.getLeaseToken())) return;
        boolean permanent = failure instanceof BadRequestException || failure instanceof AccessDeniedException;
        boolean retry = !permanent && job.getAttempts() < properties.getMaxAttempts();
        job.setState(retry ? QUEUED : FAILED); job.setLeaseUntil(null);
        job.setNextAttemptAt(Instant.now().plusSeconds(Math.min(120, 15L << Math.min(job.getAttempts(), 3))));
        job.setError(failure instanceof BadRequestException ? failure.getMessage()
                : permanent ? "Access changed. Generate a new report with your current permissions."
                : retry ? "Generation interrupted. A retry is queued." : "Could not generate the report. Request a new export.");
        audit(job, "user:" + job.getActorId(), retry ? "USER_REPORT_EXPORT_RETRY" : "USER_REPORT_EXPORT_FAILED", job.getError());
    }

    public void maintenance() {
        Instant now = Instant.now();
        for (var candidate : jobs.findByStateAndLeaseUntilBefore(PROCESSING, now)) {
            var job = jobs.lockById(candidate.getId()).orElseThrow();
            if (job.getState() != PROCESSING || !job.getLeaseUntil().isBefore(now)) continue;
            job.setState(job.getAttempts() < properties.getMaxAttempts() ? QUEUED : FAILED);
            job.setError("Worker interrupted. " + (job.getState() == QUEUED ? "Retry queued." : "Request a new export."));
            job.setNextAttemptAt(now); job.setLeaseUntil(null); job.setLeaseToken(null);
        }
        for (var candidate : jobs.findByStateAndExpiresAtBefore(READY, now)) {
            var job = jobs.lockById(candidate.getId()).orElseThrow();
            if (job.getState() != READY) continue;
            files.delete(job.getFileKey()); job.setFileKey(null); job.setRowIdsJson(null); job.setState(EXPIRED);
        }
    }

    private UserReportExportJob owned(long id, long actor) {
        return jobs.findById(id).filter(j -> j.getActorId() == actor)
                .orElseThrow(() -> new ResourceNotFoundException("Report not found"));
    }
    private UserReportExportJobDTO dto(UserReportExportJob job) { return UserReportExportJobDTO.from(job, request(job)); }
    private UserReportExportRequest request(UserReportExportJob job) {
        try { return json.readValue(job.getRequestJson(), UserReportExportRequest.class); }
        catch (Exception ex) { throw new IllegalStateException("Invalid stored report request", ex); }
    }
    private List<Long> readIds(String value) {
        try { return json.readValue(value, new TypeReference<List<Long>>() {}); }
        catch (Exception ex) { throw new IllegalStateException("Invalid stored report snapshot", ex); }
    }
    private String write(Object value) {
        try { return json.writeValueAsString(value); }
        catch (Exception ex) { throw new IllegalStateException("Could not store report request", ex); }
    }
    private void audit(UserReportExportJob job, String actor, String action, String description) {
        audits.save(Audit.builder().actor(actor).action(action).object("user-report:" + job.getId())
                .result("Success").description(description).build());
    }
    public record Claim(long id, long actorId, String token, UserReportExportRequest request, String fingerprint) {}
}
