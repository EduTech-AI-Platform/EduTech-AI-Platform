package fa.training.userservice.system.menu.module;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.service.BaseCrudServiceImpl;
import fa.training.userservice.base.crud.validation.ValidationContext;
import fa.training.userservice.system.menu.module_groups.ModuleGroup;
import fa.training.userservice.system.menu.module_groups.ModuleGroupRepository;
import fa.training.userservice.usermanagement.rbac.permission.PermissionRepository;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ModuleServiceImpl
        extends BaseCrudServiceImpl<Module, Long, ModuleDTO, ModuleFilter>
        implements ModuleService {

    ModuleRepository moduleRepository;
    ModuleMapper moduleMapper;
    ModuleGroupRepository moduleGroupsRepository;
    PermissionRepository permissionRepository;

    @Override
    protected BaseCrudRepository<Module, Long> getRepository() {
        return moduleRepository;
    }

    @Override
    protected BaseCrudMapper<Module, ModuleDTO> getMapper() {
        return moduleMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"title", "url", "description"};
    }

    @Override
    protected void beforeCreate(Module module, ModuleDTO dto, ValidationContext ctx) {
        ModuleGroup group = resolveModuleGroup(dto.getModuleGroupId(), ctx);
        if (dto.getUrl() != null && moduleRepository.existsByUrl(dto.getUrl())) {
            ctx.add("url", "Module URL already exists");
        }
        if (dto.getModuleGroupId() != null && dto.getTitle() != null
                && moduleRepository.existsByModuleGroupIdAndTitle(dto.getModuleGroupId(), dto.getTitle())) {
            ctx.add("title", "Module title already exists in this group");
        }
        validatePermission(dto.getRequiredPermissionCode(), ctx);
        if (group != null) {
            module.setModuleGroup(group);
        }
    }

    @Override
    protected void beforeUpdate(Module module, ModuleDTO dto, ValidationContext ctx) {
        Long currentGroupId = module.getModuleGroup() == null ? null : module.getModuleGroup().getId();
        Long targetGroupId = dto.getModuleGroupId() != null ? dto.getModuleGroupId() : currentGroupId;
        String targetTitle = dto.getTitle() != null ? dto.getTitle() : module.getTitle();

        if (dto.getModuleGroupId() != null) {
            ModuleGroup group = resolveModuleGroup(dto.getModuleGroupId(), ctx);
            if (group != null) module.setModuleGroup(group);
        }
        if (dto.getUrl() != null && !dto.getUrl().equals(module.getUrl())
                && moduleRepository.existsByUrlAndIdNot(dto.getUrl(), module.getId())) {
            ctx.add("url", "Module URL already exists");
        }

        boolean titleChanged = dto.getTitle() != null && !dto.getTitle().equals(module.getTitle());
        boolean groupChanged = dto.getModuleGroupId() != null && !dto.getModuleGroupId().equals(currentGroupId);
        if ((titleChanged || groupChanged) && targetGroupId != null && targetTitle != null
                && moduleRepository.existsByModuleGroupIdAndTitle(targetGroupId, targetTitle)) {
            ctx.add("title", "Module title already exists in this group");
        }
        validatePermission(dto.getRequiredPermissionCode(), ctx);
    }

    private void validatePermission(String code, ValidationContext ctx) {
        if (code != null && !code.isBlank() && permissionRepository.findByCode(code.trim().toUpperCase()).isEmpty()) {
            ctx.add("requiredPermissionCode", "Permission code does not exist");
        }
    }

    private ModuleGroup resolveModuleGroup(Long moduleGroupId, ValidationContext ctx) {
        if (moduleGroupId == null) {
            ctx.add("moduleGroupId", "Module group id is required");
            return null;
        }
        ModuleGroup group = moduleGroupsRepository.findById(moduleGroupId).orElse(null);
        if (group == null) {
            ctx.add("moduleGroupId", "Module group does not exist");
        }
        return group;
    }
}