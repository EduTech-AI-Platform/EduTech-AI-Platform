package fa.training.assessmentservice.repository;
import fa.training.assessmentservice.domain.*;
import fa.training.assessmentservice.base.crud.domain.BaseCrudRepository;
import java.util.*;

public interface TagGroupRepository extends BaseCrudRepository<TagGroup, UUID> {
    Optional<TagGroup> findByNormalizedName(String normalizedName);
}

