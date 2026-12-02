package fa.training.userservice.usermanagement.department;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@Repository
public interface DepartmentRepository extends BaseCrudRepository<Department, Long> {

    Optional<Department> findByCode(String code);

    Optional<Department> findByCodeIgnoreCase(String code);

    boolean existsByCode(String code);

    boolean existsByName(String name);

    List<Department> findByIsActiveTrueOrderByCodeAsc();

    /** Rows of [departmentId, parentDepartmentId]; parent is null for roots. */
    @Query("select d.id, p.id from Department d left join d.parentDepartment p")
    List<Object[]> findIdAndParentIdRows();

    /** Rows of [departmentId, userId] for every direct membership. */
    @Query("select d.id, m.id from Department d join d.members m")
    List<Object[]> findDepartmentIdAndMemberIdRows();

    /** Department id -> parent department id (null for roots). */
    default Map<Long, Long> findParentIdsById() {
        Map<Long, Long> parentById = new HashMap<>();
        for (Object[] row : findIdAndParentIdRows()) {
            parentById.put((Long) row[0], (Long) row[1]);
        }
        return parentById;
    }

    /** Department id -> ids of its direct members. */
    default Map<Long, Set<Long>> findMemberIdsByDepartmentId() {
        Map<Long, Set<Long>> members = new HashMap<>();
        for (Object[] row : findDepartmentIdAndMemberIdRows()) {
            members.computeIfAbsent((Long) row[0], k -> new HashSet<>()).add((Long) row[1]);
        }
        return members;
    }
}
