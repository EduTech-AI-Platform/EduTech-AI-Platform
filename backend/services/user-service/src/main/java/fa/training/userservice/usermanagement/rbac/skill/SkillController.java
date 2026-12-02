package fa.training.userservice.usermanagement.rbac.skill;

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
@RequestMapping("/api/skills")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Skill Management", description = "APIs for managing skills")
public class SkillController
        extends BaseCrudDataIoController<Skill, Long, SkillDTO, SkillFilter> {

    SkillService skillService;
    SkillRepository skillRepository;

    @Override
    protected BaseCrudService<Long, SkillDTO, SkillFilter> getService() {
        return skillService;
    }

    @Override
    protected BaseCrudRepository<Skill, Long> getRepository() {
        return skillRepository;
    }

    @Override
    protected Class<Skill> getEntityClass() {
        return Skill.class;
    }
}