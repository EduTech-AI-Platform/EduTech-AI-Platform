package fa.training.userservice.usermanagement.rbac.assignment;

import fa.training.userservice.usermanagement.rbac.role.RoleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Comparator;
import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/rbac/role-assignment-options")
public class RoleAssignmentOptionsController {

    private final RoleRepository roleRepository;

    @GetMapping
    @PreAuthorize("hasAuthority('USER_ASSIGN_ROLE')")
    public List<RoleAssignmentOptionDTO> getOptions() {
        return roleRepository.findAll().stream()
                .filter(role -> Boolean.TRUE.equals(role.getIsActive()))
                .sorted(Comparator.comparing(role -> role.getName().toUpperCase()))
                .map(role -> new RoleAssignmentOptionDTO(
                        role.getId(),
                        role.getName(),
                        role.getDescription()
                ))
                .toList();
    }
}