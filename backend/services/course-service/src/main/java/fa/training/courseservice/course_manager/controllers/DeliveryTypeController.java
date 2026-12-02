package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.base.BaseMultiCrudDataIoController;
import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.DeliveryTypeRequest;
import fa.training.courseservice.course_manager.dtos.responses.DeliveryTypeDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.DeliveryTypeSummaryResponse;
import fa.training.courseservice.course_manager.entites.DeliveryType;
import fa.training.courseservice.course_manager.repositories.DeliveryTypeRepository;
import fa.training.courseservice.course_manager.services.delivery_type.DeliveryTypeService;
import fa.training.courseservice.course_manager.utils.DeliveryTypeFilter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/delivery-types")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Delivery Type", description = "APIs for managing delivery types")
public class DeliveryTypeController
        extends BaseMultiCrudDataIoController<
                DeliveryType,
                Long,
                DeliveryTypeRequest,
                DeliveryTypeSummaryResponse,
                DeliveryTypeDetailResponse,
                DeliveryTypeFilter> {
    DeliveryTypeService deliveryTypeService;
    DeliveryTypeRepository deliveryTypeRepository;

    @Override
    protected BaseCrudRepository<DeliveryType, Long> getRepository() {
        return deliveryTypeRepository;
    }

    @Override
    protected Class<DeliveryType> getEntityClass() {
        return DeliveryType.class;
    }

    @Override
    protected BaseMultiCrudService<Long, DeliveryTypeRequest, DeliveryTypeSummaryResponse, DeliveryTypeDetailResponse, DeliveryTypeFilter> getService() {
        return deliveryTypeService;
    }
}
