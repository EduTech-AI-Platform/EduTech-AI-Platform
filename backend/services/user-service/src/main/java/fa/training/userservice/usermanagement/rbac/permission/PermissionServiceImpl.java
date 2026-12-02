package fa.training.userservice.usermanagement.rbac.permission;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.service.BaseCrudServiceImpl;
import fa.training.userservice.base.crud.validation.ValidationContext;
import fa.training.userservice.exception.BadRequestException;
import jakarta.persistence.EntityManager;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class PermissionServiceImpl
        extends BaseCrudServiceImpl<Permission, Long, PermissionDTO, PermissionFilter>
        implements PermissionService {

    PermissionMapper permissionMapper;
    PermissionRepository permissionRepository;
    EntityManager entityManager;

    @Override
    protected BaseCrudRepository<Permission, Long> getRepository() {
        return permissionRepository;
    }

    @Override
    protected BaseCrudMapper<Permission, PermissionDTO> getMapper() {
        return permissionMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"name", "code", "description", "resource", "moduleCode", "functionCode", "action"};
    }

    @Override
    @Transactional(readOnly = true)
    public Map<String, Object> getMatrixPage(int page, int size, String search) {
        List<String> allResources = findDistinctResources(search);

        int totalModules = allResources.size();
        int safeSize = Math.max(1, size);
        int totalPages = Math.max(1, (int) Math.ceil((double) totalModules / safeSize));
        int safePage = Math.max(0, Math.min(page, totalPages - 1));

        int fromIndex = safePage * safeSize;
        int toIndex = Math.min(fromIndex + safeSize, totalModules);

        List<String> pageResources = (fromIndex < totalModules)
                ? allResources.subList(fromIndex, toIndex)
                : List.of();

        List<PermissionDTO> content = pageResources.isEmpty()
                ? List.of()
                : permissionRepository.findByResourceInAndIsActiveTrueOrderByResourceAscActionAsc(pageResources)
                        .stream()
                        .map(permissionMapper::toResponse)
                        .toList();

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("content", content);
        response.put("totalModules", totalModules);
        response.put("totalPages", totalPages);
        response.put("totalElements", permissionRepository.count());
        response.put("page", safePage);
        response.put("size", safeSize);
        response.put("moduleNames", pageResources);
        return response;
    }

    private List<String> findDistinctResources(String search) {
        CriteriaBuilder cb = entityManager.getCriteriaBuilder();
        CriteriaQuery<String> cq = cb.createQuery(String.class);
        Root<Permission> root = cq.from(Permission.class);

        cq.select(root.get("resource")).distinct(true);

        Predicate predicate = cb.isTrue(root.get("isActive"));
        if (search != null && !search.isBlank()) {
            String pattern = "%" + search.trim().toLowerCase(Locale.ROOT) + "%";
            Predicate searchPredicate = cb.or(
                    cb.like(cb.lower(root.get("resource")), pattern),
                    cb.like(cb.lower(root.get("name")), pattern),
                    cb.like(cb.lower(root.get("code")), pattern)
            );
            predicate = cb.and(predicate, searchPredicate);
        }

        cq.where(predicate);
        cq.orderBy(cb.asc(root.get("resource")));

        return entityManager.createQuery(cq).getResultList();
    }

    @Override
    protected void beforeCreate(Permission permission, PermissionDTO request, ValidationContext ctx) {
        String code = normalizeCode(request.getCode(), request.getResource(), request.getAction());
        if (permissionRepository.existsByName(request.getName())) {
            ctx.add("name", "Permission name already exists");
        }
        if (permissionRepository.existsByCode(code)) {
            ctx.add("code", "Permission code already exists");
        }
        permission.setCode(code);
        permission.setModuleCode(defaultValue(request.getModuleCode(), request.getResource()));
        permission.setFunctionCode(defaultValue(request.getFunctionCode(), request.getResource()));
    }

    @Override
    protected void beforeUpdate(Permission permission, PermissionDTO request, ValidationContext ctx) {
        if (request.getName() != null
                && !request.getName().equals(permission.getName())
                && permissionRepository.existsByName(request.getName())) {
            ctx.add("name", "Permission name already exists");
        }
        if (request.getCode() != null
                && !request.getCode().equalsIgnoreCase(permission.getCode())
                && permissionRepository.existsByCode(request.getCode().trim().toUpperCase(Locale.ROOT))) {
            ctx.add("code", "Permission code already exists");
        }
        if (request.getCode() != null && !request.getCode().isBlank()) {
            permission.setCode(request.getCode().trim().toUpperCase(Locale.ROOT));
        }
        if (request.getModuleCode() != null) {
            permission.setModuleCode(request.getModuleCode().trim().toUpperCase(Locale.ROOT));
        }
        if (request.getFunctionCode() != null) {
            permission.setFunctionCode(request.getFunctionCode().trim().toUpperCase(Locale.ROOT));
        }
    }

    @Override
    protected void beforeDelete(Permission permission) {
        if (permission.getRoles() != null && !permission.getRoles().isEmpty()) {
            throw new BadRequestException("Permission assigned to roles cannot be deleted");
        }
    }

    private String normalizeCode(String code, String resource, String action) {
        String candidate = code == null || code.isBlank()
                ? resource + "_" + action
                : code;
        return candidate.trim().toUpperCase(Locale.ROOT);
    }

    private String defaultValue(String value, String fallback) {
        return value == null || value.isBlank()
                ? fallback.trim().toUpperCase(Locale.ROOT)
                : value.trim().toUpperCase(Locale.ROOT);
    }
}
