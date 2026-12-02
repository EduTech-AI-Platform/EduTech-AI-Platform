package fa.training.userservice.usermanagement.department;

import fa.training.userservice.base.crud.controller.BaseCrudDataIoController;
import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import fa.training.userservice.base.crud.service.BaseCrudService;
import fa.training.userservice.base.dataio.importer.result.ImportPreviewResult;
import fa.training.userservice.base.dataio.importer.result.ImportResult;
import fa.training.userservice.usermanagement.audit.annotation.AuditLog;
import fa.training.userservice.usermanagement.rbac.user.UserDTO;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.function.Consumer;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/departments")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Department", description = "APIs for managing departments")
public class DepartmentController
        extends BaseCrudDataIoController<Department, Long, DepartmentDTO, DepartmentFilter> {

    DepartmentService departmentService;
    DepartmentRepository departmentRepository;
    DepartmentUserService departmentUserService;
    DepartmentImportLocationBinder locationBinder;

    static final String IMPORT_PERMISSION = "DEPARTMENT_IMPORT";

    @GetMapping("/tree")
    public List<DepartmentTreeDTO> getTree() {
        return departmentService.getTree();
    }

    @GetMapping("/{id}/users")
    @PreAuthorize("hasAuthority('DEPARTMENT_READ')")
    @Operation(summary = "Get users in department")
    public ResponseEntity<Page<UserDTO>> getDepartmentUsers(
            @PathVariable Long id,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "false") boolean includeSubDepartments,
            @PageableDefault(size = 10) Pageable pageable
    ) {
        return ResponseEntity.ok(departmentUserService.getDepartmentUsers(id, search, includeSubDepartments, pageable));
    }

    @GetMapping("/{id}/available-users")
    @PreAuthorize("hasAuthority('DEPARTMENT_READ')")
    @Operation(summary = "Get available users to add into department")
    public ResponseEntity<Page<UserDTO>> getAvailableUsers(
            @PathVariable Long id,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 10) Pageable pageable
    ) {
        return ResponseEntity.ok(departmentUserService.getAvailableUsers(id, search, pageable));
    }

    @PostMapping("/{id}/users")
    @PreAuthorize("hasAnyAuthority('DEPARTMENT_UPDATE', 'USER_UPDATE')")
    @AuditLog(action = "DEPARTMENT_ADD_USERS", object = "#id")
    @Operation(summary = "Add users to department")
    public ResponseEntity<Void> addUsers(
            @PathVariable Long id,
            @Validated @RequestBody DepartmentUsersRequest request
    ) {
        departmentUserService.addUsersToDepartment(id, request.getUserIds());
        return ResponseEntity.ok().build();
    }

    @DeleteMapping("/{id}/users/{userId}")
    @PreAuthorize("hasAnyAuthority('DEPARTMENT_UPDATE', 'USER_UPDATE')")
    @AuditLog(action = "DEPARTMENT_REMOVE_USER", object = "#id")
    @Operation(summary = "Remove a user from department")
    public ResponseEntity<Void> removeUser(
            @PathVariable Long id,
            @PathVariable Long userId
    ) {
        departmentUserService.removeUserFromDepartment(id, userId);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{id}/users")
    @PreAuthorize("hasAnyAuthority('DEPARTMENT_UPDATE', 'USER_UPDATE')")
    @AuditLog(action = "DEPARTMENT_REMOVE_USERS", object = "#id")
    @Operation(summary = "Remove multiple users from department")
    public ResponseEntity<Void> removeUsers(
            @PathVariable Long id,
            @Validated @RequestBody DepartmentUsersRequest request
    ) {
        departmentUserService.removeUsersFromDepartment(id, request.getUserIds());
        return ResponseEntity.noContent().build();
    }

    /** Import into one location: chosen over the generic import when the request carries ?locationId=. */
    @PostMapping(value = "/import", consumes = "multipart/form-data", params = "locationId")
    @AuditLog(action = "IMPORT", object = "#file.originalFilename")
    @Operation(summary = "Import departments into a location")
    public ImportResult importFileToLocation(
            @RequestParam("file") MultipartFile file,
            @RequestParam Long locationId
    ) {
        authorizationService.assertPermission(IMPORT_PERMISSION);
        return importService.importFile(file, Department.class, departmentRepository,
                locationBinder.bindTo(locationId, scopeCheck()));
    }

    /** Dry run of {@link #importFileToLocation}. */
    @PostMapping(value = "/import/dry-run", consumes = "multipart/form-data", params = "locationId")
    @Operation(summary = "Preview a department import into a location")
    public ImportPreviewResult previewImportToLocation(
            @RequestParam("file") MultipartFile file,
            @RequestParam Long locationId
    ) {
        authorizationService.assertPermission(IMPORT_PERMISSION);
        return importService.previewFile(file, Department.class,
                locationBinder.bindTo(locationId, scopeCheck()));
    }

    private Consumer<Department> scopeCheck() {
        return entity -> authorizationService.assertEntityScope(IMPORT_PERMISSION, entity);
    }

    @Override
    protected BaseCrudService<Long, DepartmentDTO, DepartmentFilter> getService() {
        return departmentService;
    }

    @Override
    protected BaseCrudRepository<Department, Long> getRepository() {
        return departmentRepository;
    }

    @Override
    protected Class<Department> getEntityClass() {
        return Department.class;
    }
}

