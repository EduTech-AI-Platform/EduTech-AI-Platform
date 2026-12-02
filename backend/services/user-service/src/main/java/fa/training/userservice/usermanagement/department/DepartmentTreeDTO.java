package fa.training.userservice.usermanagement.department;

import java.util.List;

public record DepartmentTreeDTO(
        Long id,
        String code,
        String name,
        Long parentId,
        List<DepartmentTreeDTO> children
) {}