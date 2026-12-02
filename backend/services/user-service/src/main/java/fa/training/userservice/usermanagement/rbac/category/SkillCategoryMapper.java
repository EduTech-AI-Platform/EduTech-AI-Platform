package fa.training.userservice.usermanagement.rbac.category;

import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.mapper.BaseMapperConfig;
import fa.training.userservice.base.crud.mapper.IgnoreAuditFields;
import org.mapstruct.BeanMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface SkillCategoryMapper extends BaseCrudMapper<SkillCategory, SkillCategoryDTO> {
    @Override
    @BeanMapping(ignoreByDefault = false)
    SkillCategory toEntity(SkillCategoryDTO dto);
}