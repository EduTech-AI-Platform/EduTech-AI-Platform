package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.base.BaseMultiCrudController;
import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.SlotSectionRequest;
import fa.training.courseservice.course_manager.dtos.responses.SlotSectionDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.SlotSectionSummaryResponse;
import fa.training.courseservice.course_manager.repositories.SlotSectionRepository;
import fa.training.courseservice.course_manager.services.slot_section.SlotSectionService;
import fa.training.courseservice.course_manager.utils.SlotSectionFilter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/slot-sections")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Slot Section", description = "APIs for managing slot sections (individual time blocks in a pattern)")
public class SlotSectionController
        extends BaseMultiCrudController<
                Long,
                SlotSectionRequest,
                SlotSectionSummaryResponse,
                SlotSectionDetailResponse,
                SlotSectionFilter> {

    SlotSectionService slotSectionService;

    @Override
    protected BaseMultiCrudService<Long, SlotSectionRequest, SlotSectionSummaryResponse, SlotSectionDetailResponse, SlotSectionFilter> getService() {
        return slotSectionService;
    }
}
