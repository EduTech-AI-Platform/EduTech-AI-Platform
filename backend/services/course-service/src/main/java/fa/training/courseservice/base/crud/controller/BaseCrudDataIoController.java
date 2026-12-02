package fa.training.courseservice.base.crud.controller;

import fa.training.courseservice.base.crud.authorization.CrudAuthorizationPolicy;
import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.base.crud.dto.BaseDTO;
import fa.training.courseservice.base.crud.dto.BaseFilter;
import fa.training.courseservice.base.dataio.common.FileFormat;
import fa.training.courseservice.base.dataio.exporter.service.ExportService;
import fa.training.courseservice.base.dataio.importer.result.ImportPreviewResult;
import fa.training.courseservice.base.dataio.importer.result.ImportResult;
import fa.training.courseservice.base.dataio.importer.service.ImportService;
import fa.training.courseservice.init.annotation.ResourcePermission;
import fa.training.courseservice.usermanagement.audit.annotation.AuditLog;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Collection;

public abstract class BaseCrudDataIoController<
        E extends BaseEntity,
        I,
        D extends BaseDTO,
        F extends BaseFilter>
        extends BaseCrudController<I, D, F> {

    @Autowired
    protected ExportService exportService;

    @Autowired
    protected ImportService importService;

    @Autowired
    protected CrudAuthorizationPolicy authorizationService;

    protected abstract BaseCrudRepository<E, I> getRepository();

    protected abstract Class<E> getEntityClass();

    /** Feature-specific controllers can reject the generic import route when they provide a dedicated workflow. */
    protected void assertGenericImportAllowed() {}

    @GetMapping("/export")
    @AuditLog(action = "EXPORT", object = "#format")
    public void exportFile(
            @RequestParam(defaultValue = "EXCEL") FileFormat format,
            HttpServletResponse response
    ) throws IOException {
        String permission = permissionCode("EXPORT");
        Collection<E> records = authorizationService.filterEntities(
                getRepository().findAll(),
                getEntityClass(),
                permission
        );
        exportService.export(format, records.stream().toList(), getEntityClass(), response);
    }

    @PostMapping(value = "/import", consumes = "multipart/form-data")
    @AuditLog(action = "IMPORT", object = "#file.originalFilename")
    public ImportResult importFile(@RequestParam("file") MultipartFile file) {
        assertGenericImportAllowed();
        String permission = permissionCode("IMPORT");
        authorizationService.assertPermission(permission);

        return importService.importFile(
                file,
                getEntityClass(),
                getRepository(),
                entity -> authorizationService.assertEntityScope(permission, entity)
        );
    }

    /** Dry run of {@link #importFile}: returns every row with its problems, saves nothing. */
    @PostMapping(value = "/import/dry-run", consumes = "multipart/form-data")
    public ImportPreviewResult previewImport(@RequestParam("file") MultipartFile file) {
        assertGenericImportAllowed();
        String permission = permissionCode("IMPORT");
        authorizationService.assertPermission(permission);

        return importService.previewFile(
                file,
                getEntityClass(),
                entity -> authorizationService.assertEntityScope(permission, entity)
        );
    }

    private String permissionCode(String action) {
        ResourcePermission annotation = getEntityClass().getAnnotation(ResourcePermission.class);
        if (annotation == null) {
            throw new IllegalStateException(
                    "Missing @ResourcePermission on entity: " + getEntityClass().getName()
            );
        }
        return annotation.value() + "_" + action;
    }
}
