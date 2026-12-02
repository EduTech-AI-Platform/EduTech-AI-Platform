package fa.training.userservice.usermanagement.location;

import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.mapper.BaseMapperConfig;
import fa.training.userservice.base.crud.mapper.IgnoreAuditFields;
import org.mapstruct.BeanMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface LocationMapper extends BaseCrudMapper<Location, LocationDTO> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "departments", ignore = true)
    Location toEntity(LocationDTO dto);

    @Override
    @Mapping(target = "departments", ignore = true)
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    void update(@MappingTarget Location entity, LocationDTO dto);
}
