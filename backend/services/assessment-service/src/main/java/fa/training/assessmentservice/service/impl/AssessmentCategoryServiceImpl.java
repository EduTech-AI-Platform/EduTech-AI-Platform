package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.base.crud.domain.BaseCrudRepository;
import fa.training.assessmentservice.base.crud.mapper.BaseCrudMapper;
import fa.training.assessmentservice.base.crud.service.BaseCrudServiceImpl;
import fa.training.assessmentservice.base.crud.spec.AutoSpecBuilder;
import fa.training.assessmentservice.base.crud.validation.ValidationContext;
import fa.training.assessmentservice.domain.AssessmentCategory;
import fa.training.assessmentservice.dto.AssessmentCategoryDTO;
import fa.training.assessmentservice.dto.AssessmentCategoryFilter;
import fa.training.assessmentservice.mapper.AssessmentCategoryMapper;
import fa.training.assessmentservice.repository.AssessmentCategoryRepository;
import fa.training.assessmentservice.service.AssessmentCategoryService;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
public class AssessmentCategoryServiceImpl extends BaseCrudServiceImpl<AssessmentCategory,
        UUID, AssessmentCategoryDTO, AssessmentCategoryFilter> implements AssessmentCategoryService {

    private final AssessmentCategoryRepository categoryRepository;
    private final AssessmentCategoryMapper categoryMapper;

    public AssessmentCategoryServiceImpl(AutoSpecBuilder autoSpecBuilder, AssessmentCategoryRepository categoryRepository, AssessmentCategoryMapper categoryMapper) {
        super(autoSpecBuilder);
        this.categoryRepository = categoryRepository;
        this.categoryMapper = categoryMapper;
    }

    @Override
    protected BaseCrudRepository<AssessmentCategory, UUID> getRepository() {
        return categoryRepository;
    }

    @Override
    protected BaseCrudMapper<AssessmentCategory, AssessmentCategoryDTO> getMapper() {
        return categoryMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"code", "name"};
    }

    @Override
    protected void beforeCreate(AssessmentCategory category, AssessmentCategoryDTO dto,
                                ValidationContext context) {
        category.setCode(dto.getCode().trim().toUpperCase());

        if (categoryRepository.existsByCodeIgnoreCase(category.getCode())) {
            context.add("code", "Code already exists");
        }
    }
}
