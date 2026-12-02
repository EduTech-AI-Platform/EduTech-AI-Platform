package fa.training.userservice.usermanagement.importing;

import java.time.LocalDateTime;
import java.util.List;

public record UserImportBatchDTO(
        Long id,
        String originalFilename,
        String actor,
        UserImportBatchStatus status,
        int totalRows,
        int validRows,
        int invalidRows,
        int processedRows,
        int importedRows,
        int failedRows,
        LocalDateTime createdAt,
        LocalDateTime confirmedAt,
        LocalDateTime startedAt,
        LocalDateTime completedAt,
        List<UserImportRowDTO> rows
) { }
