package fa.training.courseservice.base.crud.service;

import fa.training.courseservice.base.crud.CrudAction;
import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.base.crud.dto.BaseDTO;
import fa.training.courseservice.base.crud.dto.BaseFilter;
import fa.training.courseservice.base.crud.mapper.BaseCrudMapper;
import fa.training.courseservice.base.crud.spec.AutoSpecBuilder;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.exception.ResourceNotFoundException;
import fa.training.courseservice.init.annotation.ResourcePermission;
import fa.training.courseservice.usermanagement.rbac.authorization.PermissionAuthorizationService;
import jakarta.persistence.criteria.From;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Path;
import jakarta.persistence.criteria.Predicate;
import jakarta.transaction.Transactional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

import java.lang.reflect.ParameterizedType;
import java.lang.reflect.Type;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Transactional
public abstract class BaseCrudServiceImpl<
        E extends BaseEntity,
        I,
        D extends BaseDTO,
        F extends BaseFilter> implements BaseCrudService<I, D, F> {

    @Autowired
    protected AutoSpecBuilder autoSpecBuilder;

    @Autowired
    protected PermissionAuthorizationService permissionAuthorizationService;

    protected abstract BaseCrudRepository<E, I> getRepository();
    protected abstract BaseCrudMapper<E, D> getMapper();
    protected abstract String[] searchableFields();

    protected void beforeCreate(E entity, D request, ValidationContext ctx) {}
    protected void afterCreate(E entity, D request) {}
    protected void beforeUpdate(E entity, D request, ValidationContext ctx) {}
    protected void afterUpdate(E entity, D request) {}
    protected void beforeDelete(E entity) {}
    protected void afterDelete(E entity) {}

    protected void checkPermission(CrudAction action) {
        check(buildPermission(action));
    }

    @Override
    public D create(D request) {
        String permission = buildPermission(CrudAction.CREATE);
        check(permission);

        E entity = getMapper().toEntity(request);
        ValidationContext ctx = new ValidationContext();
        beforeCreate(entity, request, ctx);
        ctx.throwIfErrors();
        permissionAuthorizationService.assertEntityScope(permission, entity);

        E saved = getRepository().save(entity);
        afterCreate(saved, request);
        return getMapper().toResponse(saved);
    }

    @Override
    public D update(I id, D request) {
        String permission = buildPermission(CrudAction.UPDATE);
        check(permission);

        E entity = getRepository().findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Entity not found"));
        permissionAuthorizationService.assertEntityScope(permission, entity);

        ValidationContext ctx = new ValidationContext();
        beforeUpdate(entity, request, ctx);
        ctx.throwIfErrors();
        permissionAuthorizationService.assertEntityScope(permission, entity);

        getMapper().update(entity, request);
        E saved = getRepository().save(entity);
        afterUpdate(saved, request);
        return getMapper().toResponse(saved);
    }

    @Override
    public void delete(I id) {
        String permission = buildPermission(CrudAction.DELETE);
        check(permission);

        E entity = getRepository().findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Entity not found"));
        permissionAuthorizationService.assertEntityScope(permission, entity);
        beforeDelete(entity);
        getRepository().delete(entity);
        afterDelete(entity);
    }

    @Override
    public D getById(I id) {
        String permission = buildPermission(CrudAction.READ);
        check(permission);

        E entity = getRepository().findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Entity not found"));
        permissionAuthorizationService.assertEntityScope(permission, entity);
        return getMapper().toResponse(entity);
    }

    @Override
    public Page<D> getAll(Pageable pageable, String search, F filter) {
        String permission = buildPermission(CrudAction.READ);
        check(permission);

        Specification<E> spec = Specification.unrestricted();
        Specification<E> filterSpec = autoSpecBuilder.build(filter);
        Specification<E> searchSpec = buildSearchSpec(search);

        if (filterSpec != null) spec = spec.and(filterSpec);
        if (searchSpec != null) spec = spec.and(searchSpec);
        spec = permissionAuthorizationService.applyDataScope(spec, getEntityClass(), permission);

        return getRepository().findAll(spec, DefaultSort.newestFirstIfUnsorted(pageable))
                .map(getMapper()::toResponse);
    }

    public void check(String permission) {
        permissionAuthorizationService.assertPermission(permission);
    }

    private String buildPermission(CrudAction action) {
        return getPermissionPrefix() + "_" + action.name();
    }

    private String getPermissionPrefix() {
        ResourcePermission annotation = getEntityClass().getAnnotation(ResourcePermission.class);
        if (annotation == null) {
            throw new IllegalStateException(
                    "Missing @ResourcePermission on entity: " + getEntityClass().getName()
            );
        }
        return annotation.value();
    }

    @SuppressWarnings("unchecked")
    protected Class<E> getEntityClass() {
        Class<?> current = getClass();
        while (current != null && current != Object.class) {
            Type genericSuperclass = current.getGenericSuperclass();
            if (genericSuperclass instanceof ParameterizedType parameterizedType) {
                Type rawType = parameterizedType.getRawType();
                if (rawType == BaseCrudServiceImpl.class) {
                    return (Class<E>) parameterizedType.getActualTypeArguments()[0];
                }
                current = rawType instanceof Class<?> rawClass ? rawClass : null;
            } else if (genericSuperclass instanceof Class<?> superclass) {
                current = superclass;
            } else {
                current = null;
            }
        }
        throw new IllegalStateException("Could not resolve CRUD entity class for " + getClass().getName());
    }

    protected Specification<E> buildSearchSpec(String keyword) {
        if (keyword == null || keyword.isBlank()) return null;
        String likePattern = "%" + keyword.toLowerCase() + "%";

        return (root, query, cb) -> {
            Map<String, From<?, ?>> joinCache = new HashMap<>();
            List<Predicate> predicates = new ArrayList<>();
            for (String field : searchableFields()) {
                try {
                    var path = root.get(field);
                    if (!String.class.equals(path.getJavaType())) continue;
                    predicates.add(cb.like(cb.lower(path.as(String.class)), likePattern));
                } catch (IllegalArgumentException ex) {
                    throw new RuntimeException("Invalid searchable field: " + field, ex);
                }
            }

            if (predicates.isEmpty()) return null;
            return cb.or(predicates.toArray(new Predicate[0]));
        };
    }

    private Path<?> resolveSearchPath(From<?, ?> root, String field, Map<String, From<?, ?>> joinCache) {
        String[] parts = field.split("\\.");
        From<?, ?> current = root;
        for (int i = 0; i < parts.length - 1; i++) {
            String part = parts[i];
            String joinKey = current.getJavaType().getName() + "." + part;
            From<?, ?> finalCurrent = current;
            current = joinCache.computeIfAbsent(joinKey, k -> finalCurrent.join(part, JoinType.LEFT));
        }
        return current.get(parts[parts.length - 1]);
    }
}
