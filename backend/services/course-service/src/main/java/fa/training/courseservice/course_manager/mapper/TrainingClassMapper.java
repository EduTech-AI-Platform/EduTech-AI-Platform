package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.base.crud.mapper.BaseMapperConfig;
import fa.training.courseservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.dtos.requests.TrainingClassRequest;
import fa.training.courseservice.course_manager.dtos.responses.ClassStaffResponse;
import fa.training.courseservice.course_manager.dtos.responses.ClassTopicResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingClassDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingClassSummaryResponse;
import fa.training.courseservice.course_manager.entites.ClassStaff;
import fa.training.courseservice.course_manager.entites.ClassTopic;
import fa.training.courseservice.course_manager.entites.TrainingClass;
import org.mapstruct.BeanMapping;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface TrainingClassMapper extends BaseMultiCrudMapper<
        TrainingClass,
        TrainingClassRequest,
        TrainingClassSummaryResponse,
        TrainingClassDetailResponse> {

    @Override
    @IgnoreAuditFields
    @Mapping(target = "program", ignore = true)
    @Mapping(target = "academyBrand", ignore = true)
    @Mapping(target = "departmentId", ignore = true)
    @Mapping(target = "departmentName", ignore = true)
    @Mapping(target = "traineeType", ignore = true)
    @Mapping(target = "trainingFormat", ignore = true)
    @Mapping(target = "skill", ignore = true)
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "deliveryType", ignore = true)
    @Mapping(target = "classTopics", ignore = true)
    @Mapping(target = "classStaffs", ignore = true)
    TrainingClass toEntity(TrainingClassRequest dto);

    @Override
    @Mapping(source = "program.id", target = "programId")
    @Mapping(source = "program.code", target = "programCode")
    @Mapping(source = "program.name", target = "programName")
    @Mapping(source = "program.version", target = "programVersion")
    @Mapping(source = "academyBrand.id", target = "academyBrandId")
    @Mapping(source = "academyBrand.code", target = "academyBrandCode")
    @Mapping(source = "academyBrand.name", target = "academyBrandName")
    @Mapping(source = "traineeType.id", target = "traineeTypeId")
    @Mapping(source = "traineeType.code", target = "traineeTypeCode")
    @Mapping(source = "traineeType.name", target = "traineeTypeName")
    @Mapping(source = "skill.id", target = "skillId")
    @Mapping(source = "skill.code", target = "skillCode")
    @Mapping(source = "skill.name", target = "skillName")
    @Mapping(source = "deliveryType.id", target = "deliveryTypeId")
    @Mapping(source = "deliveryType.code", target = "deliveryTypeCode")
    @Mapping(source = "deliveryType.name", target = "deliveryTypeName")
    @Mapping(target = "actualTraineeCount", ignore = true)
    @Mapping(target = "classAdmins", ignore = true)
    @Mapping(target = "masterTrainers", ignore = true)
    TrainingClassSummaryResponse toSummaryResponse(TrainingClass entity);

    @Override
    @Mapping(source = "program.id", target = "programId")
    @Mapping(source = "program.code", target = "programCode")
    @Mapping(source = "program.name", target = "programName")
    @Mapping(source = "program.version", target = "programVersion")
    @Mapping(source = "academyBrand.id", target = "academyBrandId")
    @Mapping(source = "academyBrand.code", target = "academyBrandCode")
    @Mapping(source = "academyBrand.name", target = "academyBrandName")
    @Mapping(source = "traineeType.id", target = "traineeTypeId")
    @Mapping(source = "traineeType.code", target = "traineeTypeCode")
    @Mapping(source = "traineeType.name", target = "traineeTypeName")
    @Mapping(source = "departmentId", target = "departmentId")
    @Mapping(target = "departmentCode", ignore = true)
    @Mapping(source = "departmentName", target = "departmentName")
    @Mapping(source = "trainingFormat.id", target = "trainingFormatId")
    @Mapping(source = "trainingFormat.code", target = "trainingFormatCode")
    @Mapping(source = "trainingFormat.name", target = "trainingFormatName")
    @Mapping(source = "skill.id", target = "skillId")
    @Mapping(source = "skill.code", target = "skillCode")
    @Mapping(source = "skill.name", target = "skillName")
    @Mapping(source = "deliveryType.id", target = "deliveryTypeId")
    @Mapping(source = "deliveryType.code", target = "deliveryTypeCode")
    @Mapping(source = "deliveryType.name", target = "deliveryTypeName")
    @Mapping(source = "classTopics", target = "classTopics")
    @Mapping(source = "classStaffs", target = "classStaffs")
    TrainingClassDetailResponse toDetailResponse(TrainingClass entity);

    @Mapping(source = "trainingClass.id", target = "trainingClassId")
    @Mapping(source = "topic.id", target = "topicId")
    @Mapping(source = "topic.code", target = "topicCode")
    @Mapping(source = "topic.name", target = "topicName")
    @Mapping(source = "topic.version", target = "topicVersion")
    @Mapping(source = "programTopic.id", target = "programTopicId")
    ClassTopicResponse toClassTopicResponse(ClassTopic classTopic);

    @Mapping(source = "trainingClass.id", target = "trainingClassId")
    @Mapping(source = "userId", target = "userId")
    @Mapping(source = "userCode", target = "userCode")
    @Mapping(source = "userEmail", target = "userEmail")
    @Mapping(source = "userFullName", target = "userFullName")
    @Mapping(source = "role.id", target = "roleId")
    @Mapping(source = "role.code", target = "roleCode")
    @Mapping(source = "role.name", target = "roleName")
    ClassStaffResponse toClassStaffResponse(ClassStaff classStaff);

    @Override
    @IgnoreAuditFields
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    @Mapping(target = "program", ignore = true)
    @Mapping(target = "academyBrand", ignore = true)
    @Mapping(target = "departmentId", ignore = true)
    @Mapping(target = "departmentName", ignore = true)
    @Mapping(target = "traineeType", ignore = true)
    @Mapping(target = "trainingFormat", ignore = true)
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "skill", ignore = true)
    @Mapping(target = "deliveryType", ignore = true)
    @Mapping(target = "classTopics", ignore = true)
    @Mapping(target = "classStaffs", ignore = true)
    void update(@MappingTarget TrainingClass entity, TrainingClassRequest dto);
}
