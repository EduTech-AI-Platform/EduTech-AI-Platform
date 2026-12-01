package fa.training.assessmentservice.mapper;

import fa.training.assessmentservice.base.crud.mapper.BaseCrudMapper;
import fa.training.assessmentservice.base.crud.mapper.BaseMapperConfig;
import fa.training.assessmentservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.assessmentservice.domain.ExamPolicy;
import fa.training.assessmentservice.dto.ExamPolicyDTO;
import org.mapstruct.BeanMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;

import fa.training.assessmentservice.domain.ExamPolicyRule;
import fa.training.assessmentservice.domain.ExamPolicyVersion;
import fa.training.assessmentservice.dto.response.PolicyRuleResponse;
import fa.training.assessmentservice.dto.response.PolicyVersionResponse;
import fa.training.assessmentservice.dto.request.PolicyRuleRequest;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class, uses = PolicyJsonMapper.class)
public interface ExamPolicyMapper extends BaseCrudMapper<ExamPolicy, ExamPolicyDTO> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "version", ignore = true)
    @Mapping(target = "isActive", ignore = true)
    ExamPolicy toEntity(ExamPolicyDTO dto);

    @Override
    @IgnoreAuditFields
    @Mapping(target = "tenantId", ignore = true)
    @Mapping(target = "ownerScope", ignore = true)
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "version", ignore = true)
    @Mapping(target = "isActive", ignore = true)
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    void update(@MappingTarget ExamPolicy entity, ExamPolicyDTO dto);

    @Mapping(target = "policyId", source = "policy.id")
    PolicyVersionResponse toVersionResponse(ExamPolicyVersion entity);

    @Mapping(
            target = "config",
            source = "configJson",
            qualifiedByName = "readPolicyConfig"
    )
    PolicyRuleResponse toRuleResponse(ExamPolicyRule entity);

    @Mapping(
            target = "config",
            source = "configJson",
            qualifiedByName = "readPolicyConfig"
    )
    PolicyRuleRequest toRuleRequest(ExamPolicyRule entity);
}
