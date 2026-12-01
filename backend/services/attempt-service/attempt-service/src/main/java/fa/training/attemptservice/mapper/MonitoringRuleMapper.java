package fa.training.attemptservice.mapper;

import fa.training.attemptservice.base.crud.mapper.BaseCrudMapper;
import fa.training.attemptservice.base.crud.mapper.BaseMapperConfig;
import fa.training.attemptservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.attemptservice.domain.MonitoringRule;
import fa.training.attemptservice.dto.MonitoringRuleDTO;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;


@Mapper(config = BaseMapperConfig.class)
public interface MonitoringRuleMapper
        extends BaseCrudMapper<MonitoringRule, MonitoringRuleDTO> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "config", ignore = true)
    MonitoringRule toEntity(MonitoringRuleDTO dto);

    @Override
    MonitoringRuleDTO toResponse(MonitoringRule entity);
}
