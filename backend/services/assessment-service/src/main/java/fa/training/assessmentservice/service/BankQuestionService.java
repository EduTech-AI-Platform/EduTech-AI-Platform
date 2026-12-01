package fa.training.assessmentservice.service;

import fa.training.assessmentservice.base.crud.service.BaseCrudService;
import fa.training.assessmentservice.domain.Question;
import fa.training.assessmentservice.dto.*;
import fa.training.assessmentservice.dto.QuestionDtos.*;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionStatus;
import java.util.*;

public interface BankQuestionService extends BaseCrudService<UUID, QuestionDTO, QuestionFilter> {
    List<QuestionDTO> createBatch(List<QuestionDTO> requests);
    List<QuestionDTO> updateBatch(List<QuestionDTO> requests);
    Map<UUID, Long> countByBankIds(Collection<UUID> bankIds);
    void delete(UUID id, Long expectedLockVersion);
    QuestionDTO setOptions(UUID id, OptionsCommand command);
    QuestionDTO setAnswers(UUID id, AnswersCommand command);
    QuestionDTO status(UUID id, QuestionStatus target, VersionCommand command);
    List<QuestionDTO> history(UUID id);
    QuestionDTO restoreRevision(UUID id, int number, VersionCommand command);
    List<QuestionDTO> export(QuestionFilter filter);
    void validateFor(QuestionDTO request, boolean active);
}
