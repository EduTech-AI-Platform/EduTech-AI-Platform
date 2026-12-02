package fa.training.userservice.usermanagement.rbac.user;

import fa.training.userservice.base.crud.controller.BaseCrudDataIoController;
import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import fa.training.userservice.base.crud.service.BaseCrudService;
import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.base.dataio.common.FileFormat;
import fa.training.userservice.usermanagement.audit.annotation.AuditLog;
import fa.training.userservice.usermanagement.importing.UserExportService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletResponse;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import java.util.Map;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/users")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "User", description = "APIs for managing users")
public class UserController
        extends BaseCrudDataIoController<User, Long, UserDTO, UserFilter> {

    UserService service;
    UserRepository repository;
    UserExportService userExportService;
    fa.training.userservice.usermanagement.rbac.authorization.PermissionAuthorizationService authorizationService;

    @GetMapping("/availability")
    @PreAuthorize("hasAuthority('USER_CREATE')")
    @Operation(summary = "Check user identifier availability")
    public Map<String, Boolean> checkAvailability(
            @RequestParam(required = false) String email,
            @RequestParam(required = false) String traineeCode) {
        return Map.of(
                "emailTaken", service.emailExists(email),
                "traineeCodeTaken", service.userCodeExists(traineeCode));
    }

    @Override
    @GetMapping("/export")
    @AuditLog(action = "EXPORT", object = "#format")
    @Transactional(readOnly = true)
    public void exportFile(
            @RequestParam(defaultValue = "EXCEL") FileFormat format,
            HttpServletResponse response
    ) throws IOException {
        if (format != FileFormat.EXCEL) {
            super.exportFile(format, response);
            return;
        }
        authorizationService.assertPermission("USER_EXPORT");
        List<User> users = authorizationService.filterEntities(
                repository.findAll(), User.class, "USER_EXPORT").stream().toList();
        byte[] content = userExportService.exportExcel(users);
        response.setContentType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        response.setHeader("Content-Disposition", "attachment; filename=\"users.xlsx\"");
        response.setHeader("Access-Control-Expose-Headers", "Content-Disposition");
        response.setContentLength(content.length);
        response.getOutputStream().write(content);
    }

    @PostMapping("/{id}/unlock")
    @PreAuthorize("hasAuthority('USER_UPDATE')")
    @AuditLog(action = "USER_UNLOCK", object = "#id", entity = User.class, getter = "email")
    @Operation(summary = "Unlock user account", description = "Manually unlocks a locked user account and resets failed attempts")
    public ResponseEntity<Void> unlockUser(@PathVariable Long id) {
        service.unlockUser(id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/resend-invitation")
    @PreAuthorize("hasAuthority('USER_UPDATE')")
    @AuditLog(action = "USER_RESEND_INVITATION", object = "#id", entity = User.class, getter = "email")
    @Operation(summary = "Resend account setup invitation", description = "Resends the account setup invitation email to an unactivated user")
    public ResponseEntity<Void> resendInvitation(@PathVariable Long id) {
        service.resendInvitation(id);
        return ResponseEntity.noContent().build();
    }

    @Override
    protected BaseCrudService<Long, UserDTO, UserFilter> getService() {
        return service;
    }

    @Override
    protected BaseCrudRepository<User, Long> getRepository() {
        return repository;
    }

    @Override
    protected Class<User> getEntityClass() {
        return User.class;
    }

    @Override
    protected void assertGenericImportAllowed() {
        throw new BadRequestException(
                "Use the user import preview and confirm workflow at /api/users/import/preview"
        );
    }
}
