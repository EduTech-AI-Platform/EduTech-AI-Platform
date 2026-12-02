package fa.training.userservice.usermanagement.audit;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface AuditRepository extends BaseCrudRepository<Audit, Long> {

    List<Audit> findTop50ByActorOrderByCreatedAtDesc(String actor);

    List<ActorProjection> findDistinctByActorIsNotNullAndActorNotOrderByActorAsc(String actor);

    @Query("SELECT DISTINCT a.module FROM Audit a WHERE a.module IS NOT NULL AND a.module <> '' ORDER BY a.module ASC")
    List<String> findDistinctModules();
}
