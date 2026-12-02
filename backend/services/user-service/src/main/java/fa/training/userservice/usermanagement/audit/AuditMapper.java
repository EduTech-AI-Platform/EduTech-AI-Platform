package fa.training.userservice.usermanagement.audit;

import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.mapper.BaseMapperConfig;
import fa.training.userservice.base.crud.mapper.IgnoreAuditFields;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface AuditMapper extends BaseCrudMapper<Audit, AuditDTO> {

    @Override
    @IgnoreAuditFields
    Audit toEntity(AuditDTO dto);
}
