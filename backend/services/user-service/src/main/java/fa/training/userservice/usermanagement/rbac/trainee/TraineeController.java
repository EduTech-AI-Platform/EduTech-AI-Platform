package fa.training.userservice.usermanagement.rbac.trainee;

import fa.training.userservice.base.crud.controller.BaseCrudDataIoController;
import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import fa.training.userservice.base.crud.service.BaseCrudService;
import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.base.crud.dto.OnCreate;
import fa.training.userservice.base.crud.dto.OnUpdate;
import fa.training.userservice.base.dataio.importer.result.ImportResult;
import org.springframework.validation.annotation.Validated;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/trainees")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Trainee", description = "APIs for managing trainees")
public class TraineeController
        extends BaseCrudDataIoController<Trainee, Long, TraineeDTO, TraineeFilter> {

    TraineeService service;
    TraineeRepository repository;

    @Override
    protected BaseCrudService<Long, TraineeDTO, TraineeFilter> getService() {
        return service;
    }

    @Override
    protected BaseCrudRepository<Trainee, Long> getRepository() {
        return repository;
    }

    @Override
    protected Class<Trainee> getEntityClass() {
        return Trainee.class;
    }

    @PostMapping
    public ResponseEntity<TraineeDTO> create(@Validated(OnCreate.class) @RequestBody TraineeDTO request) {
        throw new BadRequestException("Trainee profiles are read-only; manage trainees via User Management");
    }

    @PutMapping("/{id}")
    public ResponseEntity<TraineeDTO> update(@PathVariable Long id,
                                              @Validated(OnUpdate.class) @RequestBody TraineeDTO request) {
        throw new BadRequestException("Trainee profiles are read-only; manage trainees via User Management");
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        throw new BadRequestException("Trainee profiles are read-only; manage trainees via User Management");
    }

    @Override
    protected void assertGenericImportAllowed() {
        throw new BadRequestException("Trainee profiles are read-only; use User import");
    }

    @PostMapping(value = "/import", consumes = "multipart/form-data")
    public ImportResult importFile(@RequestParam("file") MultipartFile file) {
        throw new BadRequestException("Trainee profiles are read-only; use User import");
    }
}
