package fa.training.assessmentservice.mapper;

import fa.training.assessmentservice.base.crud.mapper.BaseCrudMapper;
import fa.training.assessmentservice.base.crud.mapper.BaseMapperConfig;
import fa.training.assessmentservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.assessmentservice.domain.Assessment;
import fa.training.assessmentservice.domain.AssessmentPolicy;
import fa.training.assessmentservice.dto.AssessmentPolicyDTO;
import org.mapstruct.BeanMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;

@Mapper(
        componentModel = "spring",
        config = BaseMapperConfig.class,
        uses = ExamPolicyMapper.class
)
public interface AssessmentPolicyMapper
        extends BaseCrudMapper<AssessmentPolicy, AssessmentPolicyDTO> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "assessment", ignore = true)
    @Mapping(target = "policyVersion", ignore = true)
    @Mapping(target = "isActive", ignore = true)
    AssessmentPolicy toEntity(AssessmentPolicyDTO dto);

    @Override
    @Mapping(target = "assessmentId", source = "assessment.id")
    @Mapping(
            target = "assessmentVersionNumber",
            source = "assessment.versionNumber"
    )
    @Mapping(target = "assessmentStatus", source = "assessment.status")
    @Mapping(target = "policyStatus", source = "policyVersion.policy.status")
    @Mapping(target = "policyMetadataVersion", source = "policyVersion.policy.version")
    AssessmentPolicyDTO toResponse(AssessmentPolicy entity);

    @Override
    @IgnoreAuditFields
    @Mapping(target = "assessment", ignore = true)
    @Mapping(target = "policyVersion", ignore = true)
    @Mapping(target = "isActive", ignore = true)
    @BeanMapping(
            nullValuePropertyMappingStrategy =
                    NullValuePropertyMappingStrategy.IGNORE
    )
    void update(
            @MappingTarget AssessmentPolicy entity,
            AssessmentPolicyDTO dto
    );

    @IgnoreAuditFields
    @Mapping(target = "assessmentId", source = "id")
    @Mapping(target = "assessmentVersionNumber", source = "versionNumber")
    @Mapping(target = "assessmentStatus", source = "status")
    @Mapping(target = "policyVersion", ignore = true)
    @Mapping(target = "policyStatus", ignore = true)
    @Mapping(target = "policyMetadataVersion", ignore = true)
    @Mapping(target = "isActive", ignore = true)
    AssessmentPolicyDTO withoutPolicy(Assessment assessment);
}
