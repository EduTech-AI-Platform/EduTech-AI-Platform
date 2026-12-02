package fa.training.courseservice.course_manager.services.slot_section;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.base.BaseMultiCrudServiceImpl;
import fa.training.courseservice.course_manager.dtos.requests.SlotSectionRequest;
import fa.training.courseservice.course_manager.dtos.responses.SlotSectionDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.SlotSectionSummaryResponse;
import fa.training.courseservice.course_manager.entites.SlotPattern;
import fa.training.courseservice.course_manager.entites.SlotSection;
import fa.training.courseservice.course_manager.mapper.SlotSectionMapper;
import fa.training.courseservice.course_manager.repositories.SlotPatternRepository;
import fa.training.courseservice.course_manager.repositories.SlotSectionRepository;
import fa.training.courseservice.course_manager.utils.SlotSectionFilter;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SlotSectionServiceImpl
        extends BaseMultiCrudServiceImpl<SlotSection, Long, SlotSectionRequest, SlotSectionSummaryResponse, SlotSectionDetailResponse, SlotSectionFilter>
        implements SlotSectionService {

    SlotSectionMapper slotSectionMapper;
    SlotSectionRepository slotSectionRepository;
    SlotPatternRepository slotPatternRepository;

    @Override
    protected BaseCrudRepository<SlotSection, Long> getRepository() {
        return slotSectionRepository;
    }

    @Override
    protected BaseMultiCrudMapper<SlotSection, SlotSectionRequest, SlotSectionSummaryResponse, SlotSectionDetailResponse> getMapper() {
        return slotSectionMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{};
    }

    @Override
    protected SlotSection resolveCreateEntity(SlotSection entity) {
        if (!Boolean.TRUE.equals(entity.getIsActive())) return entity;
        return slotSectionRepository.findBySlotPatternIdAndDayOfWeekAndSectionNo(
                entity.getSlotPattern().getId(), entity.getDayOfWeek(), entity.getSectionNo())
                .filter(existing -> Boolean.FALSE.equals(existing.getIsActive()))
                .map(existing -> {
                    existing.setStartTime(entity.getStartTime());
                    existing.setEndTime(entity.getEndTime());
                    existing.setIsActive(true);
                    return existing;
                }).orElse(entity);
    }

    @Override
    protected void beforeCreate(SlotSection entity, SlotSectionRequest request, ValidationContext ctx) {
        applySlotPattern(entity, request, ctx);

        if (entity.getSlotPattern() != null
                && slotSectionRepository.findBySlotPatternIdAndDayOfWeekAndSectionNo(
                entity.getSlotPattern().getId(), request.getDayOfWeek(), request.getSectionNo()).filter(e -> Boolean.TRUE.equals(e.getIsActive())).isPresent()) {
            ctx.add("sectionNo", "Section already exists for this pattern, day and section number");
        }
    }

    @Override
    protected void beforeUpdate(SlotSection entity, SlotSectionRequest request, ValidationContext ctx) {
        applySlotPattern(entity, request, ctx);
    }

    private void applySlotPattern(SlotSection entity, SlotSectionRequest request, ValidationContext ctx) {
        if (request.getSlotPatternId() != null) {
            SlotPattern pattern = slotPatternRepository.findById(request.getSlotPatternId()).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                    .orElse(null);
            if (pattern == null) {
                ctx.add("slotPatternId", "Slot pattern not found with id: " + request.getSlotPatternId());
            } else {
                entity.setSlotPattern(pattern);
            }
        }
    }
}
