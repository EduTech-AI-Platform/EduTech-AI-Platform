package fa.training.userservice.usermanagement.department;

import java.util.ArrayDeque;
import java.util.Collection;
import java.util.Collections;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.ArrayList;
import java.util.Map;
import java.util.Set;

/**
 * In-memory view of the department parent/child tree, used to roll members of
 * sub-departments up to their ancestors.
 */
public final class DepartmentHierarchy {

    private final Map<Long, List<Long>> childrenByParent = new HashMap<>();

    /** @param parentById department id -> parent department id (null for roots) */
    public DepartmentHierarchy(Map<Long, Long> parentById) {
        parentById.forEach((id, parentId) -> {
            if (parentId != null) {
                childrenByParent.computeIfAbsent(parentId, k -> new ArrayList<>()).add(id);
            }
        });
    }

    /** The department itself plus every descendant at any depth. Safe against parent cycles. */
    public Set<Long> subtreeIds(Long rootId) {
        Set<Long> visited = new LinkedHashSet<>();
        Deque<Long> pending = new ArrayDeque<>();
        pending.push(rootId);
        while (!pending.isEmpty()) {
            Long id = pending.pop();
            if (visited.add(id)) {
                childrenByParent.getOrDefault(id, Collections.emptyList()).forEach(pending::push);
            }
        }
        return visited;
    }

    /** Number of distinct users that are direct members of any department in the subtree. */
    public int countDistinctMembers(Long rootId, Map<Long, ? extends Collection<Long>> memberIdsByDepartment) {
        Set<Long> users = new HashSet<>();
        for (Long id : subtreeIds(rootId)) {
            Collection<Long> members = memberIdsByDepartment.get(id);
            if (members != null) {
                users.addAll(members);
            }
        }
        return users.size();
    }
}
