package fa.training.userservice.usermanagement.rbac.skill;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.service.BaseCrudServiceImpl;
import fa.training.userservice.base.crud.validation.ValidationContext;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SkillServiceImpl
        extends BaseCrudServiceImpl<Skill, Long, SkillDTO, SkillFilter>
        implements SkillService {

    SkillMapper skillMapper;
    SkillRepository skillRepository;

    @Override
    protected BaseCrudRepository<Skill, Long> getRepository() {
        return skillRepository;
    }

    @Override
    protected BaseCrudMapper<Skill, SkillDTO> getMapper() {
        return skillMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"code", "category", "name"};
    }

    @Override
    protected void beforeCreate(Skill skill, SkillDTO request, ValidationContext ctx) {
        if (skillRepository.existsByCode(request.getCode())) {
            ctx.add("code", "Skill code already exists");
        }

        if (skillRepository.existsByName(request.getName())) {
            ctx.add("name", "Skill name already exists");
        }
    }

    @Override
    protected void beforeUpdate(Skill skill, SkillDTO request, ValidationContext ctx) {
        if (request.getCode() != null &&
                !request.getCode().equals(skill.getCode()) &&
                skillRepository.existsByCode(request.getCode())) {
            ctx.add("code", "Skill code already exists");
        }

        if (request.getName() != null &&
                !request.getName().equals(skill.getName()) &&
                skillRepository.existsByName(request.getName())) {
            ctx.add("name", "Skill name already exists");
        }
    }
}