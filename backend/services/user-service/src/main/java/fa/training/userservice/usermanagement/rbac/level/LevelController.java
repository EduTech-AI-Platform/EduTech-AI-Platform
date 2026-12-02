package fa.training.userservice.usermanagement.rbac.level;

import fa.training.userservice.base.crud.controller.BaseCrudDataIoController;
import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import fa.training.userservice.base.crud.service.BaseCrudService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/user-levels")
public class LevelController extends BaseCrudDataIoController<Level, Long, LevelDTO, LevelFilter> {
    private final LevelService service;
    private final LevelRepository repository;
    @Override protected BaseCrudService<Long, LevelDTO, LevelFilter> getService() { return service; }
    @Override protected BaseCrudRepository<Level, Long> getRepository() { return repository; }
    @Override protected Class<Level> getEntityClass() { return Level.class; }
}
