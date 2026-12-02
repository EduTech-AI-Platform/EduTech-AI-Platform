package fa.training.userservice.usermanagement.rbac.assignment;

import fa.training.userservice.usermanagement.audit.annotation.AuditLog;
import fa.training.userservice.usermanagement.rbac.user.User;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/users/{userId}/role-assignments")
public class UserRoleAssignmentController {

    private final UserRoleAssignmentService assignmentService;

    @GetMapping
    @PreAuthorize("hasAuthority('USER_READ')")
    public List<RoleAssignmentDTO> getAssignments(@PathVariable Long userId) {
        return assignmentService.getAssignments(userId);
    }

    @PutMapping
    @PreAuthorize("hasAuthority('USER_ASSIGN_ROLE')")
    @AuditLog(action = "USER_ASSIGN_ROLE", object = "#userId", entity = User.class, getter = "email")
    public List<RoleAssignmentDTO> replaceAssignments(
            @PathVariable Long userId,
            @Valid @RequestBody RoleAssignmentUpdateRequest request
    ) {
        return assignmentService.replaceAssignments(userId, request.getAssignments());
    }
}