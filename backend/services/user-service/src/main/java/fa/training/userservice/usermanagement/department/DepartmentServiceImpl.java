package fa.training.userservice.usermanagement.department;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.service.BaseCrudServiceImpl;
import fa.training.userservice.base.crud.validation.ValidationContext;
import fa.training.userservice.usermanagement.location.LocationRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DepartmentServiceImpl
        extends BaseCrudServiceImpl<Department, Long, DepartmentDTO, DepartmentFilter>
        implements DepartmentService {

    DepartmentMapper departmentMapper;
    DepartmentRepository departmentRepository;
    LocationRepository locationRepository;

    @Override
    protected BaseCrudRepository<Department, Long> getRepository() {
        return departmentRepository;
    }

    @Override
    protected BaseCrudMapper<Department, DepartmentDTO> getMapper() {
        return departmentMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"code", "name", "description"};
    }

    @Override
    protected void beforeCreate(Department department, DepartmentDTO request, ValidationContext ctx) {
        if (departmentRepository.existsByCode(request.getCode())) {
            ctx.add("code", "Department code already exists");
        }

        if (request.getLocationId() != null && !locationRepository.existsById(request.getLocationId())) {
            ctx.add("locationId", "Location does not exist");
        }

        if (request.getParentDepartmentId() != null && !departmentRepository.existsById(request.getParentDepartmentId())) {
            ctx.add("parentDepartmentId", "Parent department does not exist");
        }
    }

    @Override
    protected void beforeUpdate(Department department, DepartmentDTO request, ValidationContext ctx) {
        if (request.getCode() != null &&
                !request.getCode().equals(department.getCode()) &&
                departmentRepository.existsByCode(request.getCode())) {
            ctx.add("code", "Department code already exists");
        }

        if (request.getLocationId() != null && !locationRepository.existsById(request.getLocationId())) {
            ctx.add("locationId", "Location does not exist");
        }

        if (request.getParentDepartmentId() != null) {
            if (department.getId() != null && request.getParentDepartmentId().equals(department.getId())) {
                ctx.add("parentDepartmentId", "Department cannot be its own parent");
            } else if (!departmentRepository.existsById(request.getParentDepartmentId())) {
                ctx.add("parentDepartmentId", "Parent department does not exist");
            }
        }
    }

    @Override
    @Transactional(readOnly = true)
    public Page<DepartmentDTO> getAll(Pageable pageable, String search, DepartmentFilter filter) {
        Page<DepartmentDTO> page = super.getAll(pageable, search, filter);
        if (page.isEmpty()) {
            return page;
        }
        DepartmentHierarchy hierarchy = new DepartmentHierarchy(departmentRepository.findParentIdsById());
        Map<Long, Set<Long>> membersByDepartment = departmentRepository.findMemberIdsByDepartmentId();
        page.forEach(dto -> dto.setTotalUserCount(hierarchy.countDistinctMembers(dto.getId(), membersByDepartment)));
        return page;
    }

    @Override
    @Transactional(readOnly = true)
    public List<DepartmentTreeDTO> getTree() {
        List<Department> all = departmentRepository.findAll();
        Map<Long, List<Department>> childrenMap = all.stream()
                .filter(d -> d.getParentDepartment() != null && d.getParentDepartment().getId() != null)
                .collect(Collectors.groupingBy(d -> d.getParentDepartment().getId()));

        return all.stream()
                .filter(d -> d.getParentDepartment() == null)
                .map(d -> buildTreeNode(d, childrenMap))
                .toList();
    }

    private DepartmentTreeDTO buildTreeNode(Department dept, Map<Long, List<Department>> childrenMap) {
        List<Department> children = childrenMap.getOrDefault(dept.getId(), Collections.emptyList());
        List<DepartmentTreeDTO> childNodes = children.stream()
                .map(c -> buildTreeNode(c, childrenMap))
                .toList();
        return new DepartmentTreeDTO(
                dept.getId(),
                dept.getCode(),
                dept.getName(),
                dept.getParentDepartment() != null ? dept.getParentDepartment().getId() : null,
                childNodes
        );
    }
}
