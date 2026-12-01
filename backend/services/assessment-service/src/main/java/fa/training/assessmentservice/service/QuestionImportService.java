package fa.training.assessmentservice.service;

import fa.training.assessmentservice.dto.QuestionImportDtos.ImportResult;
import org.springframework.web.multipart.MultipartFile;
import java.util.UUID;

public interface QuestionImportService {
    ImportResult importFile(UUID bankId, MultipartFile file);
}
