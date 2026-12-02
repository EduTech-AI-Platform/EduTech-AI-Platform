package fa.training.userservice.usermanagement.rbac.level;

import fa.training.userservice.base.crud.domain.BaseCrudRepository;
import fa.training.userservice.base.crud.mapper.BaseCrudMapper;
import fa.training.userservice.base.crud.service.BaseCrudServiceImpl;
import fa.training.userservice.base.crud.validation.ValidationContext;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;

@Service
@Transactional
@RequiredArgsConstructor
public class LevelServiceImpl extends BaseCrudServiceImpl<Level, Long, LevelDTO, LevelFilter> implements LevelService {
    private final LevelRepository repository;
    private final LevelMapper mapper;
    private final UserRepository userRepository;

    @Override protected BaseCrudRepository<Level, Long> getRepository() { return repository; }
    @Override protected BaseCrudMapper<Level, LevelDTO> getMapper() { return mapper; }
    @Override protected String[] searchableFields() { return new String[]{"code", "name", "type", "description"}; }
    @Override protected void beforeCreate(Level entity, LevelDTO request, ValidationContext ctx) {
        if (repository.existsByCodeIgnoreCase(request.getCode())) ctx.add("code", "Level code already exists");
    }
    @Override protected void beforeUpdate(Level entity, LevelDTO request, ValidationContext ctx) {
        if (request.getCode() != null && repository.existsByCodeIgnoreCaseAndIdNot(request.getCode(), entity.getId())) {
            ctx.add("code", "Level code already exists");
        }
    }

    @Override
    protected void beforeDelete(Level entity) {
        if (userRepository.existsByLevelId(entity.getId())) {
            throw new BadRequestException("Level is assigned to users and cannot be deleted");
        }
    }
}
