package fa.training.courseservice.course_manager.services.holiday;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.base.BaseMultiCrudServiceImpl;
import fa.training.courseservice.course_manager.dtos.requests.HolidayRequest;
import fa.training.courseservice.course_manager.dtos.responses.HolidayDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.HolidaySummaryResponse;
import fa.training.courseservice.course_manager.entites.AcademyBrand;
import fa.training.courseservice.course_manager.entites.Holiday;
import fa.training.courseservice.course_manager.mapper.HolidayMapper;
import fa.training.courseservice.course_manager.repositories.AcademyBrandRepository;
import fa.training.courseservice.course_manager.repositories.HolidayRepository;
import fa.training.courseservice.course_manager.utils.HolidayFilter;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class HolidayServiceImpl
        extends BaseMultiCrudServiceImpl<Holiday, Long, HolidayRequest, HolidaySummaryResponse, HolidayDetailResponse, HolidayFilter>
        implements HolidayService {

    HolidayMapper holidayMapper;
    HolidayRepository holidayRepository;
    AcademyBrandRepository academyBrandRepository;

    @Override
    protected BaseCrudRepository<Holiday, Long> getRepository() {
        return holidayRepository;
    }

    @Override
    protected BaseMultiCrudMapper<Holiday, HolidayRequest, HolidaySummaryResponse, HolidayDetailResponse> getMapper() {
        return holidayMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"name"};
    }

    @Override
    protected Holiday resolveCreateEntity(Holiday entity) {
        if (!Boolean.TRUE.equals(entity.getIsActive())) return entity;
        return (entity.getAcademyBrand() == null
                ? holidayRepository.findByDateAndAcademyBrandIsNull(entity.getDate())
                : holidayRepository.findByDateAndAcademyBrandId(entity.getDate(), entity.getAcademyBrand().getId()))
                .filter(existing -> Boolean.FALSE.equals(existing.getIsActive()))
                .map(existing -> {
                    existing.setName(entity.getName());
                    existing.setIsActive(true);
                    return existing;
                }).orElse(entity);
    }

    @Override
    protected void beforeCreate(Holiday entity, HolidayRequest request, ValidationContext ctx) {
        applyBrand(entity, request, ctx);

        // Kiểm tra unique (date, brand)
        boolean exists = entity.getAcademyBrand() != null
                ? holidayRepository.findByDateAndAcademyBrandId(request.getDate(), entity.getAcademyBrand().getId()).filter(e -> Boolean.TRUE.equals(e.getIsActive())).isPresent()
                : holidayRepository.findByDateAndAcademyBrandIsNull(request.getDate()).filter(e -> Boolean.TRUE.equals(e.getIsActive())).isPresent();

        if (exists) {
            ctx.add("date", "A holiday already exists on this date for the specified brand");
        }
    }

    @Override
    protected void beforeUpdate(Holiday entity, HolidayRequest request, ValidationContext ctx) {
        applyBrand(entity, request, ctx);
    }

    private void applyBrand(Holiday entity, HolidayRequest request, ValidationContext ctx) {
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
    }
}
