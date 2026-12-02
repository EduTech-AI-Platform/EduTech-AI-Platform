package fa.training.userservice.usermanagement.passwordpolicy;

import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.mapper.BaseMapperConfig;
import fa.training.userservice.base.crud.mapper.IgnoreAuditFields;
import org.mapstruct.Mapper;
import org.mapstruct.MappingTarget;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface PasswordPolicyMapper extends BaseCrudMapper<PasswordPolicy, PasswordPolicyDTO> {

    @Override
    @IgnoreAuditFields
    PasswordPolicy toEntity(PasswordPolicyDTO dto);

    @Override
    PasswordPolicyDTO toResponse(PasswordPolicy entity);

    @Override
    @IgnoreAuditFields
    void update(@MappingTarget PasswordPolicy entity, PasswordPolicyDTO dto);
}
