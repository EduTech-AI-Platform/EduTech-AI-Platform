package fa.training.userservice.system.menu.module_groups;

import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.mapper.BaseMapperConfig;
import fa.training.userservice.base.crud.mapper.IgnoreAuditFields;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface ModuleGroupMapper extends BaseCrudMapper<ModuleGroup, ModuleGroupDTO> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "modules", ignore = true)
    ModuleGroup toEntity(ModuleGroupDTO dto);
}