package fa.training.courseservice.base.dataio.importer.service;

import fa.training.courseservice.base.dataio.importer.result.ImportPreviewResult;
import fa.training.courseservice.base.dataio.importer.result.ImportResult;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.web.multipart.MultipartFile;

import java.util.function.Consumer;

public interface ImportService {

    <T, ID> ImportResult importFile(
            MultipartFile file,
            Class<T> entityClass,
            JpaRepository<T, ID> repository
    );

    default <T, ID> ImportResult importFile(
            MultipartFile file,
            Class<T> entityClass,
            JpaRepository<T, ID> repository,
            Consumer<T> validator
    ) {
        return importFile(file, entityClass, repository);
    }

    /** Runs the same checks as {@link #importFile} for every row without saving anything. */
    <T> ImportPreviewResult previewFile(
            MultipartFile file,
            Class<T> entityClass,
            Consumer<T> validator
    );
}