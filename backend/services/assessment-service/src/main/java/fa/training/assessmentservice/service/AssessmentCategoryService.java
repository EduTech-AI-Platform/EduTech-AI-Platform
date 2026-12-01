package fa.training.assessmentservice.service;

import fa.training.assessmentservice.base.crud.service.BaseCrudService;
import fa.training.assessmentservice.dto.AssessmentCategoryDTO;
import fa.training.assessmentservice.dto.AssessmentCategoryFilter;

import java.util.UUID;

public interface AssessmentCategoryService extends BaseCrudService<UUID, AssessmentCategoryDTO, AssessmentCategoryFilter> {
}
