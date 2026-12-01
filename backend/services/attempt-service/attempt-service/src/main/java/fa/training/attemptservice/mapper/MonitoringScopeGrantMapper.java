package fa.training.attemptservice.mapper;



import fa.training.attemptservice.base.crud.mapper.BaseCrudMapper;
import fa.training.attemptservice.base.crud.mapper.BaseMapperConfig;
import fa.training.attemptservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.attemptservice.domain.MonitoringScopeGrant;
import fa.training.attemptservice.dto.MonitoringScopeGrantDTO;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;


@Mapper(config = BaseMapperConfig.class)
public interface MonitoringScopeGrantMapper
        extends BaseCrudMapper<MonitoringScopeGrant, MonitoringScopeGrantDTO> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "config", ignore = true)
    MonitoringScopeGrant toEntity(MonitoringScopeGrantDTO dto);

    @Override
    MonitoringScopeGrantDTO toResponse(MonitoringScopeGrant entity);
}
