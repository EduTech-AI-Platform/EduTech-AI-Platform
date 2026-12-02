package fa.training.userservice.usermanagement.rbac.skill;

import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.mapper.BaseMapperConfig;
import fa.training.userservice.base.crud.mapper.IgnoreAuditFields;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface SkillMapper extends BaseCrudMapper<Skill, SkillDTO> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "users", ignore = true)
    @Mapping(target = "category.id", source = "categoryId")
    Skill toEntity(SkillDTO dto);

    @Override
    @Mapping(target = "categoryId", source = "category.id")
    @Mapping(target = "categoryName", source = "category.name")
    SkillDTO toResponse(Skill entity);

    @Override
    @IgnoreAuditFields
    @Mapping(target = "users", ignore = true)
    @Mapping(target = "category.id", source = "categoryId")
    void update(@MappingTarget Skill entity, SkillDTO dto);
}