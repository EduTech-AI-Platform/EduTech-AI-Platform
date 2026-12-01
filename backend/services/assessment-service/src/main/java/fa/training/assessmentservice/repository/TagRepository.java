package fa.training.assessmentservice.repository;
import fa.training.assessmentservice.domain.*;
import fa.training.assessmentservice.base.crud.domain.BaseCrudRepository;
import java.util.*;

public interface TagRepository extends BaseCrudRepository<Tag, UUID> {
    List<Tag> findAllByIdIn(Collection<UUID> ids);
    Optional<Tag> findFirstByGroupIdAndNameIgnoreCase(UUID groupId, String name);
}
