package fa.training.userservice.usermanagement.dashboard;
import fa.training.userservice.usermanagement.department.*;
import fa.training.userservice.usermanagement.rbac.authorization.*;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.access.AccessDeniedException;
import java.util.*;
import java.time.Instant;
@Service @RequiredArgsConstructor @Transactional(readOnly=true)
public class DepartmentDashboardService {
 private final PermissionAuthorizationService authorization;
 private final DepartmentRepository departments;
 private final EntityManager em;
 public record Count(String key, String label, long count) {}
 public record Option(Long id, String name) {}
 public record Result(long totalUsers, List<Count> statuses, List<Count> departments, List<Option> options, Instant generatedAt) {}
 public Result get(Long departmentId) {
  authorization.assertPermission("USER_READ");
  var scope = authorization.currentScope("USER_READ");
  var visible = departments.findAll().stream().filter(d -> scope.global() || scope.departmentIds().contains(d.getId())).toList();
  Set<Long> ids = new HashSet<>(); visible.forEach(d -> ids.add(d.getId()));
  if (departmentId != null) {
   if (!ids.contains(departmentId)) throw new AccessDeniedException("Department outside assigned scope");
   Set<Long> selected = new HashSet<>(); selected.add(departmentId);
   boolean changed; do { changed=false; for (var d : visible) if (d.getParentDepartment()!=null && selected.contains(d.getParentDepartment().getId())) changed |= selected.add(d.getId()); } while(changed);
   ids.retainAll(selected);
  }
  var options = visible.stream().map(d -> new Option(d.getId(),d.getName())).toList();
  if(ids.isEmpty()) return new Result(0,List.of(),List.of(),options,Instant.now());
  String membership = " (u.department.id in :ids or exists (select d.id from User x join x.departments d where x.id=u.id and d.id in :ids)) ";
  var statuses = em.createQuery("select u.status, count(distinct u.id) from User u where"+membership+"group by u.status", Object[].class)
    .setParameter("ids",ids).getResultList().stream().map(a -> new Count(String.valueOf(a[0]),String.valueOf(a[0]),((Number)a[1]).longValue())).toList();
  var counts = em.createQuery("select d.id, d.name, count(distinct u.id) from Department d, User u where d.id in :ids and (u.department.id=d.id or exists (select m.id from User x join x.departments m where x.id=u.id and m.id=d.id)) group by d.id,d.name",Object[].class)
    .setParameter("ids",ids).getResultList();
  Map<Long,Long> totals=new HashMap<>(); counts.forEach(a -> totals.put(((Number)a[0]).longValue(),((Number)a[2]).longValue()));
  var rows=visible.stream().filter(d -> ids.contains(d.getId())).map(d -> new Count(d.getId().toString(),d.getName(),totals.getOrDefault(d.getId(),0L))).toList();
  return new Result(statuses.stream().mapToLong(Count::count).sum(),statuses,rows,options,Instant.now());
 }
}
