package fa.training.courseservice.course_manager.services.academy_brand;

import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.base.BaseMultiCrudServiceImpl;
import fa.training.courseservice.course_manager.dtos.requests.AcademyBrandRequest;
import fa.training.courseservice.course_manager.dtos.responses.AcademyBrandDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.AcademyBrandSummaryResponse;
import fa.training.courseservice.course_manager.entites.AcademyBrand;
import fa.training.courseservice.course_manager.mapper.AcademyBrandMapper;
import fa.training.courseservice.course_manager.repositories.AcademyBrandRepository;
import fa.training.courseservice.course_manager.utils.AcademyBrandFilter;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AcademyBrandServiceImpl
        extends BaseMultiCrudServiceImpl<AcademyBrand, Long, AcademyBrandRequest, AcademyBrandSummaryResponse, AcademyBrandDetailResponse, AcademyBrandFilter>
        implements AcademyBrandService {

    AcademyBrandMapper academyBrandMapper;
    AcademyBrandRepository academyBrandRepositoty;

    @Override
    protected BaseCrudRepository<AcademyBrand, Long> getRepository() {
        return academyBrandRepositoty;
    }

    @Override
    protected BaseMultiCrudMapper<AcademyBrand, AcademyBrandRequest, AcademyBrandSummaryResponse, AcademyBrandDetailResponse> getMapper() {
        return academyBrandMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"code", "name"};
    }

    @Override
    protected void beforeCreate(AcademyBrand entity, AcademyBrandRequest request, ValidationContext ctx){
        if(academyBrandRepositoty.existsByCode(request.getCode())){
            ctx.add("code", "Academy brand code already exists");
        }

        if(academyBrandRepositoty.existsByName(request.getName())){
            ctx.add("name", "Academy brand name already exists");
        }
    }

    @Override
    protected void beforeUpdate(AcademyBrand entity, AcademyBrandRequest request, ValidationContext ctx){
        if(request.getCode() != null
                && !request.getCode().equals(entity.getCode())
                && academyBrandRepositoty.existsByCodeAndIdNot(request.getCode(), entity.getId())){
            ctx.add("code", "Academy brand code already exists");
        }

        if(request.getName() != null
            && !request.getName().equals(entity.getName())
            && academyBrandRepositoty.existsByNameAndIdNot(request.getName(), entity.getId())){
            ctx.add("name", "Academy brand name already exists");
        }
    }

}
