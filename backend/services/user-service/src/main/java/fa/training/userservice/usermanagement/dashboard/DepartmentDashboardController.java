package fa.training.userservice.usermanagement.dashboard;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
@RestController @RequiredArgsConstructor
@RequestMapping("/api/usermanagement/department-dashboard")
public class DepartmentDashboardController {
 private final DepartmentDashboardService service;
 @GetMapping public DepartmentDashboardService.Result get(@RequestParam(name="departmentId",required=false) Long id) { return service.get(id); }
}
