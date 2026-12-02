package fa.training.courseservice.course_manager.services.delivery_type;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.base.BaseMultiCrudServiceImpl;
import fa.training.courseservice.course_manager.dtos.requests.DeliveryTypeRequest;
import fa.training.courseservice.course_manager.dtos.responses.DeliveryTypeDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.DeliveryTypeSummaryResponse;
import fa.training.courseservice.course_manager.entites.DeliveryType;
import fa.training.courseservice.course_manager.mapper.DeliveryTypeMapper;
import fa.training.courseservice.course_manager.repositories.DeliveryTypeRepository;
import fa.training.courseservice.course_manager.utils.DeliveryTypeFilter;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DeliveryTypeServiceImpl
        extends BaseMultiCrudServiceImpl<DeliveryType, Long, DeliveryTypeRequest, DeliveryTypeSummaryResponse, DeliveryTypeDetailResponse, DeliveryTypeFilter>
        implements DeliveryTypeService {
    DeliveryTypeMapper deliveryTypeMapper;
    DeliveryTypeRepository deliveryTypeRepository;

    @Override
    protected BaseCrudRepository<DeliveryType, Long> getRepository() {
        return deliveryTypeRepository;
    }

    @Override
    protected BaseMultiCrudMapper<DeliveryType, DeliveryTypeRequest, DeliveryTypeSummaryResponse, DeliveryTypeDetailResponse> getMapper() {
        return deliveryTypeMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"code", "name"};
    }

    @Override
    protected void beforeCreate(DeliveryType entity, DeliveryTypeRequest request, ValidationContext ctx) {

        if (deliveryTypeRepository.existsByCode(request.getCode())) {
            ctx.add("code", "Delivery type code already exists");
        }

        if (deliveryTypeRepository.existsByName(request.getName())) {
            ctx.add("name", "Delivery type name already exists");
        }
    }

    @Override
    protected void beforeUpdate(DeliveryType entity, DeliveryTypeRequest request, ValidationContext ctx) {

        if (request.getCode() != null
                && !request.getCode().equals(entity.getCode())
                && deliveryTypeRepository.existsByCodeAndIdNot(request.getCode(), entity.getId())) {

            ctx.add("code", "Delivery type code already exists");
        }

        if (request.getName() != null
                && !request.getName().equals(entity.getName())
                && deliveryTypeRepository.existsByNameAndIdNot(request.getName(), entity.getId())) {

            ctx.add("name", "Delivery type name already exists");
        }
    }
}
