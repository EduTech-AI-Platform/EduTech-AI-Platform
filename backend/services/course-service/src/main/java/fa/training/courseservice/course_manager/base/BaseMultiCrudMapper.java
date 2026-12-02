package fa.training.courseservice.course_manager.base;

import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.base.crud.dto.BaseDTO;
import org.mapstruct.BeanMapping;
import org.mapstruct.MappingTarget;
import org.mapstruct.NullValuePropertyMappingStrategy;

public interface BaseMultiCrudMapper<
        E extends BaseEntity,
        Req extends BaseDTO,
        SumRes,
        DetRes> {

    E toEntity(Req dto);

    SumRes toSummaryResponse(E entity);

    DetRes toDetailResponse(E entity);

    default DetRes toResponse(E entity) {
        return toDetailResponse(entity);
    }

    @BeanMapping(nullValuePropertyMappingStrategy = NullValuePropertyMappingStrategy.IGNORE)
    void update(@MappingTarget E entity, Req dto);
}
