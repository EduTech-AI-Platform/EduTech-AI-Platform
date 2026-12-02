package fa.training.userservice.usermanagement.rbac.category;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.service.BaseCrudServiceImpl;
import fa.training.userservice.base.crud.validation.ValidationContext;
import fa.training.userservice.system.menu.module_groups.ModuleGroup;
import fa.training.userservice.system.menu.module_groups.ModuleGroupRepository;
import fa.training.userservice.usermanagement.rbac.permission.PermissionRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SkillCategoryServiceImpl
        extends BaseCrudServiceImpl<SkillCategory, Long, SkillCategoryDTO, SkillCategoryFilter>
        implements SkillCategoryService {

    SkillCategoryRepository skillCategoryRepository;
    SkillCategoryMapper skillCategoryMapper;

    @Override
    protected BaseCrudRepository<SkillCategory, Long> getRepository() {
        return skillCategoryRepository;
    }

    @Override
    protected BaseCrudMapper<SkillCategory, SkillCategoryDTO> getMapper() {
        return skillCategoryMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"name", "description"};
    }

    @Override
    protected void beforeCreate(SkillCategory entity, SkillCategoryDTO dto, ValidationContext ctx) {
        if (dto.getName() != null && skillCategoryRepository.existsByName(dto.getName().trim())) {
            ctx.add("name", "Skill category name already exists");
        }
    }

    @Override
    protected void beforeUpdate(SkillCategory entity, SkillCategoryDTO dto, ValidationContext ctx) {
        if (dto.getName() != null && !dto.getName().equals(entity.getName())
                && skillCategoryRepository.existsByNameAndIdNot(dto.getName().trim(), entity.getId())) {
            ctx.add("name", "Skill category name already exists");
        }
    }
}