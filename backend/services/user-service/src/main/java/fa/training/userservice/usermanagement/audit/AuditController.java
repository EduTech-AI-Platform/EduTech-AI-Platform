package fa.training.userservice.usermanagement.audit;

import fa.training.userservice.base.crud.authorization.CrudAuthorizationPolicy;
import fa.training.userservice.base.dataio.common.FileFormat;
import fa.training.userservice.base.dataio.exporter.service.ExportService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletResponse;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.util.Collection;
import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/audits")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Audit", description = "APIs for viewing and exporting audit logs")
public class AuditController {

    AuditService auditService;
    AuditRepository auditRepository;
    ExportService exportService;
    CrudAuthorizationPolicy authorizationService;

    @GetMapping
    public ResponseEntity<Page<AuditDTO>> getAll(
            @PageableDefault Pageable pageable,
            @RequestParam(required = false) String search,
            @ModelAttribute AuditFilter filter
    ) {
        return ResponseEntity.ok(auditService.getAll(pageable, search, filter));
    }

    @GetMapping("/actors")
    public ResponseEntity<List<String>> getDistinctActors() {
        return ResponseEntity.ok(auditService.getDistinctActors());
    }

    @GetMapping("/modules")
    public ResponseEntity<List<String>> getDistinctModules() {
        return ResponseEntity.ok(auditService.getDistinctModules());
    }

    @GetMapping("/{id}")
    public ResponseEntity<AuditDTO> getById(@PathVariable Long id) {
        return ResponseEntity.ok(auditService.getById(id));
    }

    @GetMapping("/export")
    public void exportFile(
            @RequestParam(defaultValue = "EXCEL") FileFormat format,
            @RequestParam(required = false) String search,
            @ModelAttribute AuditFilter filter,
            HttpServletResponse response
    ) throws IOException {
        String permission = "AUDIT_EXPORT";
        List<Audit> records = auditService.getFilteredForExport(search, filter);
        Collection<Audit> authorizedRecords = authorizationService.filterEntities(
                records,
                Audit.class,
                permission
        );
        exportService.export(format, authorizedRecords.stream().toList(), Audit.class, response);
    }
}
