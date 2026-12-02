package fa.training.courseservice.course_manager.base;

import fa.training.courseservice.base.crud.dto.BaseDTO;
import fa.training.courseservice.base.crud.dto.BaseFilter;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface BaseMultiCrudService<
        I,
        Req extends BaseDTO,
        SumRes,
        DetRes,
        F extends BaseFilter> {

    Page<SumRes> getAll(Pageable pageable, String search, F filter);

    DetRes getById(I id);

    DetRes create(Req request);

    DetRes update(I id, Req request);

    void delete(I id);
}
