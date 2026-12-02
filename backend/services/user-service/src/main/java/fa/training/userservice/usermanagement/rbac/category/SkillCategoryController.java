package fa.training.userservice.usermanagement.rbac.category;

import fa.training.userservice.base.crud.controller.BaseCrudDataIoController;
import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import fa.training.userservice.base.crud.service.BaseCrudService;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/skill-categories")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Skill Category", description = "APIs for managing skill categories")
public class SkillCategoryController
        extends BaseCrudDataIoController<SkillCategory, Long, SkillCategoryDTO, SkillCategoryFilter> {

    SkillCategoryService skillCategoryService;
    SkillCategoryRepository skillCategoryRepository;

    @Override
    protected BaseCrudService<Long, SkillCategoryDTO, SkillCategoryFilter> getService() {
        return skillCategoryService;
    }

    @Override
    protected BaseCrudRepository<SkillCategory, Long> getRepository() {
        return skillCategoryRepository;
    }

    @Override
    protected Class<SkillCategory> getEntityClass() {
        return SkillCategory.class;
    }
}