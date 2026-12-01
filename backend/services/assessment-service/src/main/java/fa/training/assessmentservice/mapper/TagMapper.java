package fa.training.assessmentservice.mapper;

import fa.training.assessmentservice.base.crud.mapper.*;
import fa.training.assessmentservice.domain.Tag;
import fa.training.assessmentservice.dto.TagDTO;
import org.mapstruct.*;

@Mapper(config = BaseMapperConfig.class)
public interface TagMapper extends BaseCrudMapper<Tag, TagDTO> {
    @Override
    @IgnoreAuditFields
    @Mapping(target = "lockVersion", ignore = true)
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "isActive", ignore = true)
    @Mapping(target = "group", ignore = true)
    Tag toEntity(TagDTO dto);

    @Override
    @IgnoreAuditFields
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    @Mapping(target = "lockVersion", ignore = true)
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "isActive", ignore = true)
    @Mapping(target = "group", ignore = true)
    void update(@MappingTarget Tag entity, TagDTO dto);

    @Override
    @Mapping(target = "groupId", source = "group.id")
    @Mapping(target = "groupName", source = "group.name")
    TagDTO toResponse(Tag entity);
}
