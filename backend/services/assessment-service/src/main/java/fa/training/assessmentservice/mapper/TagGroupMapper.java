package fa.training.assessmentservice.mapper;

import fa.training.assessmentservice.base.crud.mapper.*;
import fa.training.assessmentservice.domain.TagGroup;
import fa.training.assessmentservice.dto.TagGroupDTO;
import org.mapstruct.*;

@Mapper(config = BaseMapperConfig.class)
public interface TagGroupMapper extends BaseCrudMapper<TagGroup, TagGroupDTO> {
    @Override
    @IgnoreAuditFields
    @Mapping(target = "lockVersion", ignore = true)
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "isActive", ignore = true)
    @Mapping(target = "normalizedName", ignore = true)
    TagGroup toEntity(TagGroupDTO dto);

    @Override
    @IgnoreAuditFields
    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    @Mapping(target = "lockVersion", ignore = true)
    @Mapping(target = "status", ignore = true)
    @Mapping(target = "isActive", ignore = true)
    @Mapping(target = "normalizedName", ignore = true)
    void update(@MappingTarget TagGroup entity, TagGroupDTO dto);

    @Override
    TagGroupDTO toResponse(TagGroup entity);

}
