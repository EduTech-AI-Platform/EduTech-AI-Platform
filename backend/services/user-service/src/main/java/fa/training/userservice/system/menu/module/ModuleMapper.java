package fa.training.userservice.system.menu.module;

import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.mapper.BaseMapperConfig;
import fa.training.userservice.base.crud.mapper.IgnoreAuditFields;
import org.mapstruct.*;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface ModuleMapper extends BaseCrudMapper<Module, ModuleDTO> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "moduleGroup.id", source = "moduleGroupId")
    Module toEntity(ModuleDTO dto);

    @Override
    @Mapping(target = "moduleGroupId", source = "moduleGroup.id")
    ModuleDTO toResponse(Module entity);

    @Override
    @Mapping(target = "moduleGroup.id", source = "moduleGroupId")
    void update(@MappingTarget Module entity, ModuleDTO dto);
}