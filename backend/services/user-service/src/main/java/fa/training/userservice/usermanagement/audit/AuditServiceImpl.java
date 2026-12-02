package fa.training.userservice.usermanagement.audit;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.service.BaseCrudServiceImpl;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class AuditServiceImpl
        extends BaseCrudServiceImpl<Audit, Long, AuditDTO, AuditFilter>
        implements AuditService {

    AuditMapper auditMapper;
    AuditRepository auditRepository;

    @Override
    protected BaseCrudRepository<Audit, Long> getRepository() {
        return auditRepository;
    }

    @Override
    protected BaseCrudMapper<Audit, AuditDTO> getMapper() {
        return auditMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"actor", "action", "module", "object", "result", "description"};
    }

    @Override
    public List<String> getDistinctActors() {
        return auditRepository.findDistinctByActorIsNotNullAndActorNotOrderByActorAsc("")
                .stream()
                .map(ActorProjection::getActor)
                .toList();
    }

    @Override
    public List<String> getDistinctModules() {
        return auditRepository.findDistinctModules();
    }

    @Override
    public Page<AuditDTO> getAll(Pageable pageable, String search, AuditFilter filter) {
        normalizeTimeFilter(filter);
        return super.getAll(pageable, search, filter);
    }

    @Override
    public List<Audit> getFilteredForExport(String search, AuditFilter filter) {
        normalizeTimeFilter(filter);
        Specification<Audit> spec = Specification.unrestricted();
        Specification<Audit> filterSpec = autoSpecBuilder.build(filter);
        Specification<Audit> searchSpec = buildSearchSpec(search);

        if (filterSpec != null) {
            spec = spec.and(filterSpec);
        }
        if (searchSpec != null) {
            spec = spec.and(searchSpec);
        }

        return auditRepository.findAll(spec, Sort.by(Sort.Direction.DESC, "createdAt"));
    }

    private void normalizeTimeFilter(AuditFilter filter) {
        if (filter == null) {
            return;
        }
        if (filter.getDate() != null) {
            if (filter.getHour() != null) {
                filter.setFromTime(filter.getDate().atTime(filter.getHour(), 0, 0));
                filter.setToTime(filter.getDate().atTime(filter.getHour(), 59, 59, 999999999));
            } else if (filter.getStartHour() != null || filter.getEndHour() != null) {
                int start = filter.getStartHour() != null ? filter.getStartHour() : 0;
                int end = filter.getEndHour() != null ? filter.getEndHour() : 23;
                filter.setFromTime(filter.getDate().atTime(start, 0, 0));
                filter.setToTime(filter.getDate().atTime(end, 59, 59, 999999999));
            } else {
                if (filter.getFromTime() == null) {
                    filter.setFromTime(filter.getDate().atStartOfDay());
                }
                if (filter.getToTime() == null) {
                    filter.setToTime(filter.getDate().atTime(23, 59, 59, 999999999));
                }
            }
        } else if (filter.getHour() != null && filter.getFromTime() == null && filter.getToTime() == null) {
            LocalDate today = LocalDate.now();
            filter.setFromTime(today.atTime(filter.getHour(), 0, 0));
            filter.setToTime(today.atTime(filter.getHour(), 59, 59, 999999999));
        }
    }

    @Override
    public AuditDTO create(AuditDTO request) {
        throw new UnsupportedOperationException("Manual creation of audit logs is not allowed");
    }

    @Override
    public AuditDTO update(Long id, AuditDTO request) {
        throw new UnsupportedOperationException("Updating audit logs is not allowed");
    }

    @Override
    public void delete(Long id) {
        throw new UnsupportedOperationException("Deleting audit logs is not allowed");
    }
}
