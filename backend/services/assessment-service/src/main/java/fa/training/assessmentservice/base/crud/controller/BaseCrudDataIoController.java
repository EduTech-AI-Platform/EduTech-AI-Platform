package fa.training.assessmentservice.base.crud.controller;

import fa.training.assessmentservice.base.crud.domain.BaseCrudRepository;
import fa.training.assessmentservice.base.crud.domain.BaseEntity;
import fa.training.assessmentservice.base.crud.dto.BaseDTO;
import fa.training.assessmentservice.base.crud.dto.BaseFilter;
import fa.training.assessmentservice.base.dataio.common.FileFormat;
import fa.training.assessmentservice.base.dataio.exporter.service.ExportService;
import fa.training.assessmentservice.base.dataio.importer.result.ImportResult;
import fa.training.assessmentservice.base.dataio.importer.service.ImportService;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

public abstract class BaseCrudDataIoController<E extends BaseEntity, I,
        D extends BaseDTO,
        F extends BaseFilter>
        extends BaseCrudController<I, D, F> {

    protected final ExportService exportService;

    protected final ImportService importService;

    public BaseCrudDataIoController(ExportService exportService, ImportService importService) {
        this.exportService = exportService;
        this.importService = importService;
    }

    protected abstract BaseCrudRepository<E, I> getRepository();

    protected abstract Class<E> getEntityClass();

    @GetMapping("/export")
    public void exportFile(
            @RequestParam(defaultValue = "EXCEL") FileFormat format,
            HttpServletResponse response
    ) throws IOException {
        exportService.export(
                format,
                getRepository().findAll(),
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
}
