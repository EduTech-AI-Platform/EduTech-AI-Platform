package fa.training.userservice.usermanagement.rbac.level;

import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.mapper.BaseMapperConfig;
import fa.training.userservice.base.crud.mapper.IgnoreAuditFields;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface LevelMapper extends BaseCrudMapper<Level, LevelDTO> {
    @Override
    @IgnoreAuditFields
    @Mapping(target = "users", ignore = true)
    Level toEntity(LevelDTO dto);

    @Override
    LevelDTO toResponse(Level entity);

    @Override
    @IgnoreAuditFields
    @Mapping(target = "users", ignore = true)
    void update(@MappingTarget Level entity, LevelDTO dto);
}
