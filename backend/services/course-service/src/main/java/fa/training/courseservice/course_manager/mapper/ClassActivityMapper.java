package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.course_manager.dtos.responses.ClassActivityResponse;
import fa.training.courseservice.course_manager.entites.ClassActivity;
import fa.training.courseservice.course_manager.enums.ClassActivityType;
import org.mapstruct.*;

@Mapper(componentModel = "spring", imports = ClassActivityType.class)
public interface ClassActivityMapper {
    @Mapping(target = "trainingClassId", source = "trainingClass.id")
    @Mapping(target = "trainingClassCode", source = "trainingClass.code")
    @Mapping(target = "actorId", source = "actorId")
    @Mapping(target = "avatarUrl", ignore = true)
    @Mapping(target = "updatedAt", expression = "java(entity.getType() == ClassActivityType.HISTORY ? null : entity.getUpdatedAt())")
    ClassActivityResponse toResponse(ClassActivity entity);

}
