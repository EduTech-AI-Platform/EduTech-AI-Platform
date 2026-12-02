package fa.training.userservice.usermanagement.department;

import fa.training.userservice.exception.ResourceNotFoundException;
import fa.training.userservice.usermanagement.rbac.authorization.PermissionAuthorizationService;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserDTO;
import fa.training.userservice.usermanagement.rbac.user.UserMapper;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DepartmentUserServiceImpl implements DepartmentUserService {

    DepartmentRepository departmentRepository;
    UserRepository userRepository;
    UserMapper userMapper;
    PermissionAuthorizationService authorizationService;

    private void assertDepartmentModifyAccess(Long departmentId) {
        String permission = authorizationService.hasPermission("DEPARTMENT_UPDATE") ? "DEPARTMENT_UPDATE" : "USER_UPDATE";
        authorizationService.assertPermission(permission);
        if (authorizationService.hasGlobalScope(permission)) {
            return;
        }
        Set<Long> allowedDepts = authorizationService.accessibleDepartmentIds(permission);
        if (departmentId == null || !allowedDepts.contains(departmentId)) {
            throw new AccessDeniedException("You do not have permission to manage users in this department");
        }
    }

    private void assertDepartmentReadAccess(Long departmentId) {
        String permission = authorizationService.hasPermission("DEPARTMENT_READ") ? "DEPARTMENT_READ" : "USER_READ";
        authorizationService.assertPermission(permission);
        if (authorizationService.hasGlobalScope(permission)) {
            return;
        }
        Set<Long> allowedDepts = authorizationService.accessibleDepartmentIds(permission);
        if (departmentId == null || !allowedDepts.contains(departmentId)) {
            throw new AccessDeniedException("You do not have permission to view users in this department");
        }
    }

    @Override
    @Transactional(readOnly = true)
    public Page<UserDTO> getDepartmentUsers(Long departmentId, String search, boolean includeSubDepartments,
                                            Pageable pageable) {
        assertDepartmentReadAccess(departmentId);
        if (!departmentRepository.existsById(departmentId)) {
            throw new ResourceNotFoundException("Department", "id", departmentId);
        }
        Specification<User> membership = includeSubDepartments
                ? inAnyDepartment(new DepartmentHierarchy(departmentRepository.findParentIdsById()).subtreeIds(departmentId))
                : inDepartment(departmentId);
        Specification<User> spec = Specification.where(membership).and(matchesKeyword(search));
        return userRepository.findAll(spec, pageable).map(userMapper::toResponse);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<UserDTO> getAvailableUsers(Long departmentId, String search, Pageable pageable) {
        assertDepartmentReadAccess(departmentId);
        if (!departmentRepository.existsById(departmentId)) {
            throw new ResourceNotFoundException("Department", "id", departmentId);
        }
        Specification<User> spec = Specification.where(notInDepartment(departmentId)).and(matchesKeyword(search));
        return userRepository.findAll(spec, pageable).map(userMapper::toResponse);
    }

    @Override
    public void addUsersToDepartment(Long departmentId, List<Long> userIds) {
        assertDepartmentModifyAccess(departmentId);
        Department department = departmentRepository.findById(departmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Department", "id", departmentId));

        if (userIds == null || userIds.isEmpty()) {
            return;
        }

        List<User> users = userRepository.findAllById(userIds);
        for (User user : users) {
            if (user.getDepartments() == null) {
                user.setDepartments(new HashSet<>());
            }
            boolean alreadyInDept = user.getDepartments().stream()
                    .anyMatch(d -> Objects.equals(d.getId(), departmentId));
            if (!alreadyInDept) {
                user.getDepartments().add(department);
            }
            if (user.getDepartment() == null) {
                user.setDepartment(department);
            }
        }
        userRepository.saveAll(users);
    }

    @Override
    public void removeUserFromDepartment(Long departmentId, Long userId) {
        assertDepartmentModifyAccess(departmentId);
        if (!departmentRepository.existsById(departmentId)) {
            throw new ResourceNotFoundException("Department", "id", departmentId);
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        removeDepartmentFromUser(user, departmentId);
        userRepository.save(user);
    }

    @Override
    public void removeUsersFromDepartment(Long departmentId, List<Long> userIds) {
        assertDepartmentModifyAccess(departmentId);
        if (userIds == null || userIds.isEmpty()) {
            return;
        }
        if (!departmentRepository.existsById(departmentId)) {
            throw new ResourceNotFoundException("Department", "id", departmentId);
        }
        List<User> users = userRepository.findAllById(userIds);
        for (User user : users) {
            removeDepartmentFromUser(user, departmentId);
        }
        userRepository.saveAll(users);
    }

    /** Users whose "departments" set contains the department. */
    static Specification<User> inDepartment(Long departmentId) {
        return (root, query, cb) -> {
            query.distinct(true);
            return cb.equal(root.join("departments").get("id"), departmentId);
        };
    }

    /** Users whose "departments" set contains any of the given departments, each user once. */
    static Specification<User> inAnyDepartment(Collection<Long> departmentIds) {
        return (root, query, cb) -> {
            query.distinct(true);
            return root.join("departments").get("id").in(departmentIds);
        };
    }

    /** Users not in the department, including users without any department. */
    static Specification<User> notInDepartment(Long departmentId) {
        return (root, query, cb) -> {
            Subquery<Long> members = query.subquery(Long.class);
            Root<User> member = members.from(User.class);
            members.select(member.get("id"))
                    .where(cb.equal(member.join("departments").get("id"), departmentId));
            return cb.not(root.get("id").in(members));
        };
    }

    /** Case-insensitive match on user code, email, first or last name; no filter when search is blank. */
    static Specification<User> matchesKeyword(String search) {
        if (search == null || search.isBlank()) {
            return null;
        }
        String like = "%" + search.trim().toLowerCase() + "%";
        return (root, query, cb) -> cb.or(
                cb.like(cb.lower(root.get("userCode")), like),
                cb.like(cb.lower(root.get("email")), like),
                cb.like(cb.lower(root.get("firstName")), like),
                cb.like(cb.lower(root.get("lastName")), like));
    }

    private void removeDepartmentFromUser(User user, Long departmentId) {
        if (user.getDepartments() != null) {
            user.getDepartments().removeIf(d -> Objects.equals(d.getId(), departmentId));
        }
        if (user.getDepartment() != null && Objects.equals(user.getDepartment().getId(), departmentId)) {
            if (user.getDepartments() != null && !user.getDepartments().isEmpty()) {
                user.setDepartment(user.getDepartments().iterator().next());
            } else {
                user.setDepartment(null);
            }
        }
    }
}
