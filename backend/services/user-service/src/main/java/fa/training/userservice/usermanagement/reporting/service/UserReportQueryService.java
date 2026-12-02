package fa.training.userservice.usermanagement.reporting.service;

import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.usermanagement.rbac.assignment.ScopeType;
import fa.training.userservice.usermanagement.rbac.user.*;
import fa.training.userservice.usermanagement.rbac.trainee.Trainee;
import fa.training.userservice.usermanagement.reporting.config.UserReportProperties;
import fa.training.userservice.usermanagement.reporting.dto.*;
import fa.training.userservice.usermanagement.reporting.query.*;
import fa.training.userservice.usermanagement.reporting.service.UserReportAuthorizationService.Access;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import java.time.Instant;
import java.util.*;

@Service @RequiredArgsConstructor @Transactional(readOnly = true)
public class UserReportQueryService {
    private final UserRepository users;
    private final UserReportRepository reports;
    private final UserReportSpecification specifications;
    private final UserReportAuthorizationService authorization;
    private final UserReportProperties properties;
    private final fa.training.userservice.usermanagement.department.DepartmentRepository departments;

    public UserReportOptionsDTO options() {
        Access access = authorization.resolve(authorization.currentActorId(), false);
        var criteria = new UserReportCriteria(null, false, null, null, null, null, null, null);
        var visible = specifications.visibleDepartments(criteria, access);
        var departmentOptions = departments.findAll().stream().filter(d -> access.allows(d.getId()))
                .sorted(Comparator.comparing(d -> d.getName()))
                .map(d -> new UserReportOptionsDTO.Option(d.getId(), d.getCode() + " — " + d.getName())).toList();
        return new UserReportOptionsDTO(departmentOptions, reports.roles(specifications.build(criteria, access, visible), access));
    }

    public Page<UserReportRowDTO> preview(UserReportCriteria criteria, int page, int size) {
        if (page < 0 || size < 1 || size > 100) throw new BadRequestException("Page size must be between 1 and 100");
        Access access = authorization.resolve(authorization.currentActorId(), false);
        Set<Long> visible = specifications.visibleDepartments(criteria, access);
        var results = users.findAll(specifications.build(criteria, access, visible), PageRequest.of(page, size, Sort.by("id")));
        reports.warm(results.getContent());
        return results.map(user -> row(user, access, visible));
    }

    public UserReportSummaryDTO summary(UserReportCriteria criteria) {
        return summarize(criteria, authorization.resolve(authorization.currentActorId(), false));
    }

    private UserReportSummaryDTO summarize(UserReportCriteria criteria, Access access) {
        var visible = specifications.visibleDepartments(criteria, access);
        var spec = specifications.build(criteria, access, visible);
        return new UserReportSummaryDTO(users.count(spec), reports.group(spec, false, visible),
                reports.group(spec, true, visible), Instant.now());
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ, timeout = 120)
    public Snapshot snapshot(long actorId, UserReportCriteria criteria) {
        Access access = authorization.resolve(actorId, true);
        var visible = specifications.visibleDepartments(criteria, access);
        var results = users.findAll(specifications.build(criteria, access, visible),
                PageRequest.of(0, properties.getMaxRows() + 1, Sort.by("id")));
        if (results.getTotalElements() > properties.getMaxRows())
            throw new BadRequestException("Report exceeds the configured row limit. Narrow the filters.");
        reports.warm(results.getContent());
        return new Snapshot(results.getContent().stream().map(user -> row(user, access, visible)).toList(),
                summarize(criteria, access), access.fingerprint());
    }

    public void validateDownload(long actorId, UserReportCriteria criteria, String fingerprint, List<Long> ids) {
        Access access = authorization.resolve(actorId, true);
        if (!access.fingerprint().equals(fingerprint))
            throw new AccessDeniedException("Report scope changed. Generate a new report.");
        var visible = specifications.visibleDepartments(criteria, access);
        // Recheck current membership: a user may have moved outside the scope after generation.
        var spec = specifications.build(criteria, access, visible);
        for (int offset = 0; offset < ids.size(); offset += 300) {
            var batch = ids.subList(offset, Math.min(offset + 300, ids.size()));
            if (users.count(spec.and((root, q, cb) -> root.get("id").in(batch))) != batch.size())
                throw new AccessDeniedException("Report data changed. Generate a new report.");
        }
    }

    private UserReportRowDTO row(User user, Access access, Set<Long> visible) {
        List<String> departments = user.getAllDepartments().stream()
                .filter(d -> visible == null || visible.contains(d.getId()))
                .map(d -> d.getName()).filter(Objects::nonNull).distinct().sorted().toList();
        List<String> roles = user.getRoleAssignments().stream()
                .filter(a -> Boolean.TRUE.equals(a.getIsActive()) && a.getRole() != null && Boolean.TRUE.equals(a.getRole().getIsActive()))
                .filter(a -> access.global() || a.getScopeType() == ScopeType.GLOBAL
                        || (a.getDepartment() != null && access.departmentIds().contains(a.getDepartment().getId())))
                .map(a -> a.getRole().getName()).distinct().sorted().toList();
        String traineeCode = user instanceof Trainee ? user.getUserCode() : null;
        return new UserReportRowDTO(user.getId(), traineeCode, user.getFirstName(), user.getLastName(),
                user.getEmail(), user.getStatus() == null ? "Unknown" : user.getStatus().name(), departments,
                roles, user.getCreatedAt(), user.getAccountSetupCompletedAt());
    }
    public record Snapshot(List<UserReportRowDTO> rows, UserReportSummaryDTO summary, String fingerprint) {}
}
