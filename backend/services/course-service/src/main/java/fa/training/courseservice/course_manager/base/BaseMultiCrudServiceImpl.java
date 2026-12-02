package fa.training.courseservice.course_manager.base;

import fa.training.courseservice.base.crud.CrudAction;
import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.base.crud.dto.BaseDTO;
import fa.training.courseservice.base.crud.dto.BaseFilter;
import fa.training.courseservice.base.crud.service.DefaultSort;
import fa.training.courseservice.base.crud.spec.AutoSpecBuilder;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.exception.BadRequestException;
import fa.training.courseservice.exception.ResourceNotFoundException;
import fa.training.courseservice.init.annotation.ResourcePermission;
import fa.training.courseservice.security.CurrentActor;
import jakarta.persistence.criteria.Predicate;
import jakarta.transaction.Transactional;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.lang.reflect.ParameterizedType;
import java.lang.reflect.Type;
import java.util.ArrayList;
import java.util.List;

@Transactional
public abstract class BaseMultiCrudServiceImpl<
        E extends BaseEntity,
        I,
        Req extends BaseDTO,
        SumRes,
        DetRes,
        F extends BaseFilter> implements BaseMultiCrudService<I, Req, SumRes, DetRes, F> {

    @Autowired
    protected AutoSpecBuilder autoSpecBuilder;

    protected abstract BaseCrudRepository<E, I> getRepository();
    protected abstract BaseMultiCrudMapper<E, Req, SumRes, DetRes> getMapper();
    protected abstract String[] searchableFields();

    protected void beforeCreate(E entity, Req request, ValidationContext ctx) {}
    protected void afterCreate(E entity, Req request) {}
    protected E resolveCreateEntity(E entity) { return entity; }

    protected void beforeUpdate(E entity, Req request, ValidationContext ctx) {}
    protected void afterUpdate(E entity, Req request) {}

    protected void beforeDelete(E entity) {}
    protected void afterDelete(E entity) {}

    protected void checkPermission(CrudAction action) {
        String permission = buildPermission(action);
        check(permission);
    }

    @Override
    public Page<SumRes> getAll(Pageable pageable, String search, F filter) {
        checkPermission(CrudAction.READ);

        Specification<E> spec = (root, query, cb) -> cb.isTrue(root.get("isActive"));
        Specification<E> filterSpec = autoSpecBuilder.build(filter);
        Specification<E> searchSpec = buildSearchSpec(search);

        if (filterSpec != null) spec = spec.and(filterSpec);
        if (searchSpec != null) spec = spec.and(searchSpec);

        return getRepository().findAll(spec, DefaultSort.newestFirstIfUnsorted(pageable))
                .map(getMapper()::toSummaryResponse);
    }

    @Override
    public DetRes getById(I id) {
        checkPermission(CrudAction.READ);

        return getRepository().findById(id)
                .filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .map(getMapper()::toDetailResponse)
                .orElseThrow(() -> new ResourceNotFoundException("Entity not found"));
    }

    @Override
    public DetRes create(Req request) {
        checkPermission(CrudAction.CREATE);

        E entity = getMapper().toEntity(request);
        ValidationContext ctx = new ValidationContext();

        beforeCreate(entity, request, ctx);
        ctx.throwIfErrors();

        E saved = getRepository().save(resolveCreateEntity(entity));
        afterCreate(saved, request);

        return getMapper().toDetailResponse(saved);
    }

    @Override
    public DetRes update(I id, Req request) {
        checkPermission(CrudAction.UPDATE);

        E entity = getRepository().findById(id)
                .filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Entity not found"));

        if (Boolean.FALSE.equals(request.getIsActive())) {
            throw new BadRequestException("Use DELETE to deactivate this resource");
        }
        ValidationContext ctx = new ValidationContext();

        beforeUpdate(entity, request, ctx);
        ctx.throwIfErrors();

        getMapper().update(entity, request);

        E saved = getRepository().save(entity);
        afterUpdate(saved, request);

        return getMapper().toDetailResponse(saved);
    }

    @Override
    public void delete(I id) {
        checkPermission(CrudAction.DELETE);

        E entity = getRepository().findById(id)
                .filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Entity not found"));

        beforeDelete(entity);
        entity.setIsActive(false);
        getRepository().save(entity);
        afterDelete(entity);
    }

    private String buildPermission(CrudAction action) {
        return getPermissionPrefix() + "_" + action.name();
    }

    private String getPermissionPrefix() {
        ResourcePermission annotation =
                getEntityClass().getAnnotation(ResourcePermission.class);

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
            Type genericSuper = current.getGenericSuperclass();
            if (genericSuper instanceof ParameterizedType parameterizedType) {
                return (Class<E>) parameterizedType.getActualTypeArguments()[0];
            }
            current = current.getSuperclass();
        }
        throw new IllegalStateException("Missing generic superclass ParameterizedType for " + getClass());
    }

    public void check(String permission) {
        Authentication auth =
                SecurityContextHolder.getContext().getAuthentication();

        if (auth == null) {
            throw new AccessDeniedException("Unauthorized");
        }

        boolean allowed = auth.getAuthorities()
                .stream()
                .anyMatch(a -> a.getAuthority().equals(permission));

        String email;
        Object principal = auth.getPrincipal();

        if (principal instanceof CurrentActor actor) {
            email = actor.email() != null ? actor.email() : String.valueOf(actor.userId());
        } else {
            email = principal.toString();
        }

        if (!allowed) {
            throw new AccessDeniedException(
                    email + " do not have permission: " + permission
            );
        }
    }

    protected Specification<E> buildSearchSpec(String keyword) {
        if (keyword == null || keyword.isBlank()) return null;

        String likePattern = "%" + keyword.toLowerCase() + "%";

        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            for (String field : searchableFields()) {
                try {
                    var path = root.get(field);
                    if (!String.class.equals(path.getJavaType())) {
                        continue;
                    }
                    predicates.add(cb.like(cb.lower(path.as(String.class)), likePattern));
                } catch (IllegalArgumentException ex) {
                    throw new RuntimeException("Invalid searchable field: " + field, ex);
                }
            }

            if (predicates.isEmpty()) {
                return null;
            }

            return cb.or(predicates.toArray(new Predicate[0]));
        };
    }
}
