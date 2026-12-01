package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.base.crud.service.BaseCrudServiceImpl;
import fa.training.assessmentservice.base.crud.spec.AutoSpecBuilder;
import fa.training.assessmentservice.base.crud.validation.ValidationContext;
import fa.training.assessmentservice.domain.*;
import fa.training.assessmentservice.dto.*;
import fa.training.assessmentservice.dto.QuestionDtos.VersionCommand;
import fa.training.assessmentservice.enums.QuestionEnums.CatalogStatus;
import fa.training.assessmentservice.exception.*;
import fa.training.assessmentservice.mapper.TagMapper;
import fa.training.assessmentservice.helper.QuestionRules;
import fa.training.assessmentservice.repository.*;
import fa.training.assessmentservice.service.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

import static fa.training.assessmentservice.helper.QuestionRules.*;

@Service
@Transactional
public class TagServiceImpl extends BaseCrudServiceImpl<Tag, UUID, TagDTO, TagFilter>
        implements TagService {
    private final TagRepository repository;
    private final TagMapper mapper;
    private final QuestionRules rules;
    private final TagGroupRepository groups;

    public TagServiceImpl(AutoSpecBuilder specs, TagRepository repository, TagMapper mapper,
                          QuestionRules rules, TagGroupRepository groups) {
        super(specs);
        this.repository = repository;
        this.mapper = mapper;
        this.rules = rules;
        this.groups = groups;
    }

    @Override
    protected TagRepository getRepository() {
        return repository;
    }

    @Override
    protected TagMapper getMapper() {
        return mapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"name"};
    }

    @Override
    public Page<TagDTO> getAll(Pageable pageable, String search, TagFilter filter) {
        Specification<Tag> spec = autoSpecBuilder.<Tag, TagFilter>build(filter);
        if (filter != null && filter.getStatus() != null) {
            var statusSpec = (Specification<Tag>) (root, query, cb) -> filter.getStatus() == CatalogStatus.ACTIVE
                    ? cb.and(cb.equal(root.get("status"), CatalogStatus.ACTIVE), cb.equal(root.get("group").get("status"), CatalogStatus.ACTIVE))
                    : cb.or(cb.equal(root.get("status"), CatalogStatus.ARCHIVED), cb.equal(root.get("group").get("status"), CatalogStatus.ARCHIVED));
            spec = spec == null ? statusSpec : spec.and(statusSpec);
        }
        if (search != null && !search.isBlank()) {
            var pattern = "%" + search.strip().toLowerCase(Locale.ROOT) + "%";
            var searchSpec = (Specification<Tag>) (root, query, cb) -> cb.like(cb.lower(root.get("name")), pattern);
            spec = spec == null ? searchSpec : spec.and(searchSpec);
        }
        return repository.findAll(spec, page(pageable)).map(mapper::toResponse);
    }

    @Override
    protected void beforeCreate(Tag entity, TagDTO request, ValidationContext validation) {
        if (request.getGroupId() == null) validation.add("groupId", "Tag group is required");
        validateName(request.getName(), validation);
        validation.throwIfErrors();
        entity.setName(request.getName());
        entity.setGroup(activeGroup(request.getGroupId()));
    }

    @Override
    protected void beforeUpdate(Tag entity, TagDTO request, ValidationContext validation) {
        rules.version(request.getExpectedLockVersion(), entity.getLockVersion());
        if (request.getName() == null) request.setName(entity.getName());
        if (request.getGroupId() == null) request.setGroupId(entity.getGroup().getId());
        if (!entity.getGroup().getId().equals(request.getGroupId()))
            validation.add("groupId", "Tag group cannot be changed");
        activeGroup(request.getGroupId());
        validateName(request.getName(), validation);
        entity.setName(request.getName());
    }

    @Override
    protected void beforeDelete(Tag entity) {
        throw new BadRequestException("Use archive to preserve shared tag references");
    }

    @Override
    public TagDTO activate(UUID id, VersionCommand command) {
        var entity = repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Tag not found"));
        rules.version(command.expectedLockVersion(), entity.getLockVersion());
        activeGroup(entity.getGroup().getId());
        entity.setStatus(CatalogStatus.ACTIVE);
        return mapper.toResponse(repository.saveAndFlush(entity));
    }

    @Override
    public TagDTO archive(UUID id, VersionCommand command) {
        var entity = repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Tag not found"));
        rules.version(command.expectedLockVersion(), entity.getLockVersion());
        entity.setStatus(CatalogStatus.ARCHIVED);
        return mapper.toResponse(repository.saveAndFlush(entity));
    }

    private TagGroup activeGroup(UUID id) {
        var group = groups.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Tag group not found"));
        if (group.getStatus() != CatalogStatus.ACTIVE) throw new BadRequestException("Tag group is archived");
        return group;
    }

    private void validateName(String name, ValidationContext validation) {
        if (name == null || name.isBlank()) validation.add("name", "Tag name is required");
        else if (name.strip().length() < 2 || name.strip().length() > 50)
            validation.add("name", "Tag name must have 2 to 50 characters");
    }
}
