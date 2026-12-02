package fa.training.courseservice.course_manager.controllers;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.course_manager.base.BaseMultiCrudDataIoController;
import fa.training.courseservice.course_manager.base.BaseMultiCrudService;
import fa.training.courseservice.course_manager.dtos.requests.SlotPatternRequest;
import fa.training.courseservice.course_manager.dtos.responses.SlotPatternDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.SlotPatternSummaryResponse;
import fa.training.courseservice.course_manager.entites.SlotPattern;
import fa.training.courseservice.course_manager.repositories.SlotPatternRepository;
import fa.training.courseservice.course_manager.services.slot_pattern.SlotPatternService;
import fa.training.courseservice.course_manager.utils.SlotPatternFilter;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/slot-patterns")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Slot Pattern", description = "APIs for managing slot patterns (weekly schedule templates)")
public class SlotPatternController
        extends BaseMultiCrudDataIoController<
                SlotPattern,
                Long,
                SlotPatternRequest,
                SlotPatternSummaryResponse,
                SlotPatternDetailResponse,
                SlotPatternFilter> {

    SlotPatternService slotPatternService;
    SlotPatternRepository slotPatternRepository;

    @Override
    protected BaseCrudRepository<SlotPattern, Long> getRepository() {
        return slotPatternRepository;
    }

    @Override
    protected Class<SlotPattern> getEntityClass() {
        return SlotPattern.class;
    }

    @Override
    protected BaseMultiCrudService<Long, SlotPatternRequest, SlotPatternSummaryResponse, SlotPatternDetailResponse, SlotPatternFilter> getService() {
        return slotPatternService;
    }
}
