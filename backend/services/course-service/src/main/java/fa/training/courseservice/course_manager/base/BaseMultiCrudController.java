package fa.training.courseservice.course_manager.base;

import fa.training.courseservice.base.crud.dto.BaseDTO;
import fa.training.courseservice.base.crud.dto.BaseFilter;
import fa.training.courseservice.base.crud.dto.OnCreate;
import fa.training.courseservice.base.crud.dto.OnUpdate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

public abstract class BaseMultiCrudController<
        I,
        Req extends BaseDTO,
        SumRes,
        DetRes,
        F extends BaseFilter> {

    protected abstract BaseMultiCrudService<I, Req, SumRes, DetRes, F> getService();

    @GetMapping
    public ResponseEntity<Page<SumRes>> getAll(
            @PageableDefault Pageable pageable,
            @RequestParam(required = false) String search,
            @ModelAttribute F filter
    ) {
        return ResponseEntity.ok(
                getService().getAll(pageable, search, filter)
        );
    }

    @GetMapping("/{id}")
    public ResponseEntity<DetRes> getById(
            @PathVariable I id
    ) {
        return ResponseEntity.ok(getService().getById(id));
    }

    @PostMapping
    public ResponseEntity<DetRes> create(
            @Validated(OnCreate.class) @RequestBody Req request
    ) {
        return ResponseEntity.ok(getService().create(request));
    }

    @PutMapping("/{id}")
    public ResponseEntity<DetRes> update(
            @PathVariable I id,
            @Validated(OnUpdate.class) @RequestBody Req request
    ) {
        return ResponseEntity.ok(getService().update(id, request));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @PathVariable I id
    ) {
        getService().delete(id);
        return ResponseEntity.noContent().build();
    }
}
