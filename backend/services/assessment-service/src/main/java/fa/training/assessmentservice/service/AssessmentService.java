package fa.training.assessmentservice.service;

import fa.training.assessmentservice.base.crud.service.BaseCrudService;
import fa.training.assessmentservice.dto.AssessmentDTO;
import fa.training.assessmentservice.dto.AssessmentAvailabilityRequest;
import fa.training.assessmentservice.dto.AssessmentAvailabilityResponse;
import fa.training.assessmentservice.dto.AssessmentBankQuestionStatsDTO;
import fa.training.assessmentservice.dto.AssessmentBankQuestionStatsRequest;
import fa.training.assessmentservice.dto.AssessmentFilter;
import fa.training.assessmentservice.dto.AssessmentQuestionCandidateDTO;
import fa.training.assessmentservice.dto.AssessmentQuestionSelectionRequest;
import fa.training.assessmentservice.domain.Assessment;
import fa.training.assessmentservice.enums.QuestionEnums.Difficulty;
import fa.training.assessmentservice.enums.QuestionEnums.QuestionType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.UUID;
import java.util.List;

public interface AssessmentService extends BaseCrudService<UUID, AssessmentDTO, AssessmentFilter> {
    List<AssessmentBankQuestionStatsDTO> getBankQuestionStats(AssessmentBankQuestionStatsRequest request);
    AssessmentAvailabilityResponse checkAvailability(AssessmentAvailabilityRequest request);
    Page<AssessmentQuestionCandidateDTO> getQuestionCandidates(UUID id, UUID bankId, QuestionType type,
                                                               Difficulty difficulty, String search, Pageable pageable);
    List<AssessmentQuestionCandidateDTO> getSelectedQuestions(UUID id);
    List<AssessmentQuestionCandidateDTO> replaceSelectedQuestions(UUID id, AssessmentQuestionSelectionRequest request);
    List<AssessmentQuestionCandidateDTO> fillRandomQuestions(UUID id);
    AssessmentDTO publish(UUID id);
    AssessmentDTO duplicate(UUID id);
    List<AssessmentDTO> getVersions(UUID id);
    Assessment preparePolicyChange(UUID id);
}
