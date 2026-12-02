package fa.training.courseservice.base.crud.authorization;

import org.springframework.data.jpa.domain.Specification;

import java.util.Collection;

/**
 * Authorization boundary used by shared CRUD and data-I/O infrastructure.
 * Feature modules provide the policy implementation.
 */
public interface CrudAuthorizationPolicy {

    void assertPermission(String permissionCode);

    void assertGlobalScope(String permissionCode);

    void assertEntityScope(String permissionCode, Object entity);

    <E> Specification<E> applyDataScope(
            Specification<E> existing,
            Class<E> entityClass,
            String permissionCode
    );

    <E> Collection<E> filterEntities(
            Collection<E> entities,
            Class<E> entityClass,
            String permissionCode
    );
}
