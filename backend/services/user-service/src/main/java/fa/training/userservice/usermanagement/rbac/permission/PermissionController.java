package fa.training.userservice.usermanagement.rbac.permission;

import fa.training.userservice.base.crud.controller.BaseCrudDataIoController;
import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import fa.training.userservice.base.crud.service.BaseCrudService;
import fa.training.userservice.base.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/permissions")
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
@Tag(name = "Permission", description = "APIs for managing permissions")
public class PermissionController
        extends BaseCrudDataIoController<Permission, Long, PermissionDTO, PermissionFilter> {

    PermissionService permissionService;
    PermissionRepository permissionRepository;

    @GetMapping("/matrix-page")
    @PreAuthorize("hasAuthority('PERMISSION_READ')")
    @Operation(summary = "Get permission matrix paged by complete modules")
    public ApiResponse<Map<String, Object>> getMatrixPage(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "5") int size,
            @RequestParam(required = false) String search
    ) {
        return ApiResponse.success(permissionService.getMatrixPage(page, size, search));
    }

    @Override
    protected BaseCrudService<Long, PermissionDTO, PermissionFilter> getService() {
        return permissionService;
    }

    @Override
    protected BaseCrudRepository<Permission, Long> getRepository() {
        return permissionRepository;
    }

    @Override
    protected Class<Permission> getEntityClass() {
        return Permission.class;
    }
}
