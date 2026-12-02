package fa.training.courseservice.course_manager.services.slot_pattern;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.base.BaseMultiCrudServiceImpl;
import fa.training.courseservice.course_manager.dtos.requests.SlotPatternRequest;
import fa.training.courseservice.course_manager.dtos.responses.SlotPatternDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.SlotPatternSummaryResponse;
import fa.training.courseservice.course_manager.entites.AcademyBrand;
import fa.training.courseservice.course_manager.entites.SlotPattern;
import fa.training.courseservice.course_manager.mapper.SlotPatternMapper;
import fa.training.courseservice.course_manager.repositories.AcademyBrandRepository;
import fa.training.courseservice.course_manager.repositories.SlotPatternRepository;
import fa.training.courseservice.course_manager.utils.SlotPatternFilter;
import fa.training.courseservice.usermanagement.integration.UserDirectoryClient;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class SlotPatternServiceImpl
        extends BaseMultiCrudServiceImpl<SlotPattern, Long, SlotPatternRequest, SlotPatternSummaryResponse, SlotPatternDetailResponse, SlotPatternFilter>
        implements SlotPatternService {

    SlotPatternMapper slotPatternMapper;
    SlotPatternRepository slotPatternRepository;
    AcademyBrandRepository academyBrandRepository;
    UserDirectoryClient userDirectoryClient;

    @Override
    protected BaseCrudRepository<SlotPattern, Long> getRepository() {
        return slotPatternRepository;
    }

    @Override
    protected BaseMultiCrudMapper<SlotPattern, SlotPatternRequest, SlotPatternSummaryResponse, SlotPatternDetailResponse> getMapper() {
        return slotPatternMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"code", "name"};
    }

    @Override
    protected void beforeCreate(SlotPattern entity, SlotPatternRequest request, ValidationContext ctx) {
        if (slotPatternRepository.existsByCode(request.getCode())) {
            ctx.add("code", "Slot pattern code already exists");
        }
        applyRelations(entity, request, ctx);
    }

    @Override
    protected void beforeUpdate(SlotPattern entity, SlotPatternRequest request, ValidationContext ctx) {
        if (request.getCode() != null
                && !request.getCode().equals(entity.getCode())
                && slotPatternRepository.existsByCodeAndIdNot(request.getCode(), entity.getId())) {
            ctx.add("code", "Slot pattern code already exists");
        }
        applyRelations(entity, request, ctx);
    }

    @Override
    protected void beforeDelete(SlotPattern entity) {
        entity.getSlotSections().forEach(section -> section.setIsActive(false));
    }

    private void applyRelations(SlotPattern entity, SlotPatternRequest request, ValidationContext ctx) {
        if (request.getAcademyBrandId() != null) {
            AcademyBrand brand = academyBrandRepository.findById(request.getAcademyBrandId()).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                    .orElse(null);
            if (brand == null) {
                ctx.add("academyBrandId", "Academy brand not found with id: " + request.getAcademyBrandId());
            } else {
                entity.setAcademyBrand(brand);
            }
        } else {
            entity.setAcademyBrand(null);
        }

        if (request.getDepartmentId() != null) {
            UserDirectoryClient.DepartmentSummary dept = userDirectoryClient.findDepartmentById(request.getDepartmentId())
                    .orElse(null);
            if (dept == null) {
                ctx.add("departmentId", "Department not found with id: " + request.getDepartmentId());
            } else {
                entity.setDepartmentId(dept.id());
                entity.setDepartmentCode(dept.code());
                entity.setDepartmentName(dept.name());
            }
        } else {
            entity.setDepartmentId(null);
            entity.setDepartmentCode(null);
            entity.setDepartmentName(null);
        }
    }
}
