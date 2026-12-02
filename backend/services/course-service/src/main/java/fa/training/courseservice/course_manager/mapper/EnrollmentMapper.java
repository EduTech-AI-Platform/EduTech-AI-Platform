package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.base.crud.mapper.BaseMapperConfig;
import fa.training.courseservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.dtos.requests.EnrollmentRequest;
import fa.training.courseservice.course_manager.dtos.responses.EnrollmentDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.EnrollmentSummaryResponse;
import fa.training.courseservice.course_manager.entites.Enrollment;
import org.mapstruct.BeanMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface EnrollmentMapper extends
        BaseMultiCrudMapper<Enrollment, EnrollmentRequest, EnrollmentSummaryResponse, EnrollmentDetailResponse> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "trainingClass", ignore = true)
    @Mapping(target = "traineeId", ignore = true)
    @Mapping(target = "traineeCode", ignore = true)
    @Mapping(target = "traineeName", ignore = true)
    @Mapping(target = "traineeEmail", ignore = true)
    @Mapping(target = "traineeAccount", ignore = true)
    Enrollment toEntity(EnrollmentRequest dto);

    @Override
    @Mapping(target = "trainingClassId", source = "trainingClass.id")
    @Mapping(target = "trainingClassCode", source = "trainingClass.code")
    @Mapping(target = "traineeId", source = "traineeId")
    @Mapping(target = "traineeCode", source = "traineeCode")
    @Mapping(target = "traineeName", source = "traineeName")
    @Mapping(target = "traineeEmail", source = "traineeEmail")
    EnrollmentDetailResponse toDetailResponse(Enrollment entity);

    @Override
    @Mapping(target = "trainingClassId", source = "trainingClass.id")
    @Mapping(target = "trainingClassCode", source = "trainingClass.code")
    @Mapping(target = "traineeId", source = "traineeId")
    @Mapping(target = "traineeCode", source = "traineeCode")
    @Mapping(target = "traineeName", source = "traineeName")
    @Mapping(target = "traineeEmail", source = "traineeEmail")
    EnrollmentSummaryResponse toSummaryResponse(Enrollment entity);

    @Override
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    @Mapping(target = "trainingClass", ignore = true)
    @Mapping(target = "traineeId", ignore = true)
    @Mapping(target = "traineeCode", ignore = true)
    @Mapping(target = "traineeName", ignore = true)
    @Mapping(target = "traineeEmail", ignore = true)
    @Mapping(target = "traineeAccount", ignore = true)
    void update(@MappingTarget Enrollment entity, EnrollmentRequest dto);
}
