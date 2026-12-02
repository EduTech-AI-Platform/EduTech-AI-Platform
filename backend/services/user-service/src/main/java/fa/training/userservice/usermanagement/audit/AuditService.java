package fa.training.userservice.usermanagement.audit;

import fa.training.userservice.base.crud.service.BaseCrudService;

import java.util.List;

public interface AuditService
        extends BaseCrudService<Long, AuditDTO, AuditFilter> {

    List<String> getDistinctActors();

    List<String> getDistinctModules();

    List<Audit> getFilteredForExport(String search, AuditFilter filter);
}
