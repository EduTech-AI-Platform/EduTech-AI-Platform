package fa.training.assessmentservice.mapper;


import fa.training.assessmentservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.assessmentservice.base.crud.mapper.BaseCrudMapper;
import fa.training.assessmentservice.base.crud.mapper.BaseMapperConfig;
import fa.training.assessmentservice.domain.Rubric;
import fa.training.assessmentservice.dto.RubricDTO;
import org.mapstruct.*;


@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface RubricMapper extends BaseCrudMapper<Rubric, RubricDTO> {

    @Override
    @IgnoreAuditFields
    Rubric toEntity(RubricDTO dto);

    @Override
    @BeanMapping(
            // Chỉ cập nhật các field được khai báo bằng @Mapping bên dưới.
            ignoreByDefault = true,

            // Giữ cách xử lý null hiện tại: null không ghi đè dữ liệu cũ.
            nullValuePropertyMappingStrategy =
                    NullValuePropertyMappingStrategy.IGNORE
    )
    @Mapping(target = "title", source = "title")
    @Mapping(target = "description", source = "description")
    void update(@MappingTarget Rubric entity, RubricDTO dto);
}
