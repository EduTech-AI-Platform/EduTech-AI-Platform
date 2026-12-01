package fa.training.attemptservice.mapper;


import fa.training.attemptservice.base.crud.mapper.BaseCrudMapper;
import fa.training.attemptservice.base.crud.mapper.BaseMapperConfig;
import fa.training.attemptservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.attemptservice.domain.MonitoringConfig;
import fa.training.attemptservice.dto.MonitoringConfigDTO;
import org.mapstruct.Mapper;
import org.mapstruct.BeanMapping;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;

@Mapper(config = BaseMapperConfig.class, uses = {
        MonitoringRuleMapper.class,
        MonitoringScopeGrantMapper.class
})
public interface MonitoringConfigMapper
        extends BaseCrudMapper<MonitoringConfig, MonitoringConfigDTO> {


    @Override
    @IgnoreAuditFields
    @Mapping(target = "rules", ignore = true)
    @Mapping(target = "permissions", ignore = true)
    MonitoringConfig toEntity(MonitoringConfigDTO dto);

    @Override
    MonitoringConfigDTO toResponse(MonitoringConfig entity);

    @Override
    @IgnoreAuditFields
    @Mapping(target = "rules", ignore = true)
    @Mapping(target = "permissions", ignore = true)
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.SET_TO_NULL)
    void update(@MappingTarget MonitoringConfig entity, MonitoringConfigDTO dto);

}
