package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.base.crud.mapper.BaseMapperConfig;
import fa.training.courseservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.dtos.requests.DeliveryTypeRequest;
import fa.training.courseservice.course_manager.dtos.responses.DeliveryTypeDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.DeliveryTypeSummaryResponse;
import fa.training.courseservice.course_manager.entites.DeliveryType;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface DeliveryTypeMapper extends BaseMultiCrudMapper<
        DeliveryType,
        DeliveryTypeRequest,
        DeliveryTypeSummaryResponse,
        DeliveryTypeDetailResponse> {

    @Override
    @IgnoreAuditFields
    DeliveryType toEntity(DeliveryTypeRequest dto);
}
