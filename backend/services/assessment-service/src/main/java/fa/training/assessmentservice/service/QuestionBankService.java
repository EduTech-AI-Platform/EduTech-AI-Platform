package fa.training.assessmentservice.service;

import fa.training.assessmentservice.base.crud.service.BaseCrudService;
import fa.training.assessmentservice.dto.*;
import fa.training.assessmentservice.dto.QuestionDtos.VersionCommand;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import java.util.UUID;

public interface QuestionBankService extends BaseCrudService<UUID, QuestionBankDTO, QuestionBankFilter> {
    QuestionBankDTO archive(UUID id, VersionCommand command);
    QuestionBankDTO restore(UUID id, VersionCommand command);
    QuestionBankDTO publish(UUID id, VersionCommand command);
    QuestionBankDTO moveToDraft(UUID id, VersionCommand command);
    Page<QuestionBankDTO> getVisible(Pageable pageable, String search, QuestionBankFilter filter);
    boolean isTitleAvailable(String title, UUID excludeId);
}
