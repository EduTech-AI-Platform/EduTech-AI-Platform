package fa.training.courseservice.course_manager.mapper;

import fa.training.courseservice.base.crud.mapper.BaseMapperConfig;
import fa.training.courseservice.base.crud.mapper.IgnoreAuditFields;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.dtos.requests.TechnicalGroupRequest;
import fa.training.courseservice.course_manager.dtos.responses.TechnicalGroupDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TechnicalGroupSummaryResponse;
import fa.training.courseservice.course_manager.entites.TechnicalGroup;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring", config = BaseMapperConfig.class)
public interface TechnicalGroupMapper extends
        BaseMultiCrudMapper<TechnicalGroup, TechnicalGroupRequest, TechnicalGroupSummaryResponse, TechnicalGroupDetailResponse> {

    @Override
    @IgnoreAuditFields
    TechnicalGroup toEntity(TechnicalGroupRequest dto);
}
