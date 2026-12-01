package fa.training.assessmentservice.base.crud.service;

import fa.training.assessmentservice.base.crud.dto.BaseDTO;
import fa.training.assessmentservice.base.crud.dto.BaseFilter;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface BaseCrudService<
        I,
        D extends BaseDTO,
        F extends BaseFilter> {

    Page<D> getAll(Pageable pageable, String search, F filter);

    D getById(I id);

    D create(D request);

    D update(I id, D request);

    D patch(I id, D request);

    void delete(I id);
}

