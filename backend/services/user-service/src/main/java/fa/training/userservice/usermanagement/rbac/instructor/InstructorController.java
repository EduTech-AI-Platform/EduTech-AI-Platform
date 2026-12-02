package fa.training.userservice.usermanagement.rbac.instructor;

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
@RequestMapping("/api/instructors")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Instructor", description = "APIs for managing instructors")
public class InstructorController
        extends BaseCrudDataIoController<Instructor, Long, InstructorDTO, InstructorFilter> {

    InstructorService service;
    InstructorRepository repository;

    @Override
    protected BaseCrudService<Long, InstructorDTO, InstructorFilter> getService() {
        return service;
    }

    @Override
    protected BaseCrudRepository<Instructor, Long> getRepository() {
        return repository;
    }

    @Override
    protected Class<Instructor> getEntityClass() {
        return Instructor.class;
    }

    @PostMapping
    public ResponseEntity<InstructorDTO> create(@Validated(OnCreate.class) @RequestBody InstructorDTO request) {
        throw new BadRequestException("Instructor profiles are read-only; manage instructors via User Management");
    }

    @PutMapping("/{id}")
    public ResponseEntity<InstructorDTO> update(@PathVariable Long id,
                                                 @Validated(OnUpdate.class) @RequestBody InstructorDTO request) {
        throw new BadRequestException("Instructor profiles are read-only; manage instructors via User Management");
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        throw new BadRequestException("Instructor profiles are read-only; manage instructors via User Management");
    }

    @Override
    protected void assertGenericImportAllowed() {
        throw new BadRequestException("Instructor profiles are read-only; use User import");
    }

    @PostMapping(value = "/import", consumes = "multipart/form-data")
    public ImportResult importFile(@RequestParam("file") MultipartFile file) {
        throw new BadRequestException("Instructor profiles are read-only; use User import");
    }
}
