package fa.training.courseservice.course_manager.base;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.base.crud.dto.BaseDTO;
import fa.training.courseservice.base.crud.dto.BaseFilter;
import fa.training.courseservice.base.dataio.common.FileFormat;
import fa.training.courseservice.base.dataio.exporter.service.ExportService;
import fa.training.courseservice.base.dataio.importer.result.ImportPreviewResult;
import fa.training.courseservice.base.dataio.importer.result.ImportResult;
import fa.training.courseservice.base.dataio.importer.service.ImportService;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

public abstract class BaseMultiCrudDataIoController<
        E extends BaseEntity,
        I,
        Req extends BaseDTO,
        SumRes,
        DetRes,
        F extends BaseFilter>
        extends BaseMultiCrudController<I, Req, SumRes, DetRes, F> {

    @Autowired
    protected ExportService exportService;

    @Autowired
    protected ImportService importService;

    protected abstract BaseCrudRepository<E, I> getRepository();

    protected abstract Class<E> getEntityClass();

    @GetMapping("/export")
    public void exportFile(
            @RequestParam(defaultValue = "EXCEL") FileFormat format,
            HttpServletResponse response
    ) throws IOException {
        exportService.export(
                format,
                getRepository().findAll((root, query, cb) -> cb.isTrue(root.get("isActive"))),
                getEntityClass(),
                response
        );
    }

    @PostMapping(value = "/import", consumes = "multipart/form-data")
    public ImportResult importFile(
            @RequestParam("file") MultipartFile file
    ) {
        return importService.importFile(
                file,
                getEntityClass(),
                getRepository()
        );
    }

    /** Controllers whose /import is not the generic row import should return false (the UI then imports directly). */
    protected boolean supportsImportPreview() {
        return true;
    }

    /** Dry run of {@link #importFile}: returns every row with its problems, saves nothing. */
    @PostMapping(value = "/import/dry-run", consumes = "multipart/form-data")
    public ImportPreviewResult previewImport(
            @RequestParam("file") MultipartFile file
    ) {
        if (!supportsImportPreview()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Import preview is not available for this data.");
        }
        return importService.previewFile(file, getEntityClass(), ignored -> {});
    }
}
