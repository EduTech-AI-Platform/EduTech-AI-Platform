package fa.training.assessmentservice.service.impl;

import fa.training.assessmentservice.base.crud.service.BaseCrudServiceImpl;
import fa.training.assessmentservice.base.crud.spec.AutoSpecBuilder;
import fa.training.assessmentservice.base.crud.validation.ValidationContext;
import fa.training.assessmentservice.domain.*;
import fa.training.assessmentservice.dto.*;
import fa.training.assessmentservice.dto.QuestionDtos.VersionCommand;
import fa.training.assessmentservice.enums.QuestionEnums.CatalogStatus;
import fa.training.assessmentservice.exception.*;
import fa.training.assessmentservice.mapper.TagGroupMapper;
import fa.training.assessmentservice.helper.QuestionRules;
import fa.training.assessmentservice.repository.*;
import fa.training.assessmentservice.service.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

import static fa.training.assessmentservice.helper.QuestionRules.*;

@Service
@Transactional
public class TagGroupServiceImpl extends BaseCrudServiceImpl<TagGroup, UUID, TagGroupDTO, TagGroupFilter>
        implements TagGroupService {
    private final TagGroupRepository repository;
    private final TagGroupMapper mapper;
    private final QuestionRules rules;

    public TagGroupServiceImpl(AutoSpecBuilder specs, TagGroupRepository repository, TagGroupMapper mapper,
                               QuestionRules rules) {
        super(specs);
        this.repository = repository;
        this.mapper = mapper;
        this.rules = rules;
    }

    @Override
    protected TagGroupRepository getRepository() {
        return repository;
    }

    @Override
    protected TagGroupMapper getMapper() {
        return mapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"name"};
    }

    @Override
    public Page<TagGroupDTO> getAll(Pageable pageable, String search, TagGroupFilter filter) {
        return super.getAll(page(pageable), search, filter);
    }

    @Override
    protected void beforeCreate(TagGroup entity, TagGroupDTO request, ValidationContext validation) {
        if (request.getName() == null || request.getName().isBlank()) validation.add("name", "Name is required");
        if (request.getCategory() == null) validation.add("category", "Category is required");
        validation.throwIfErrors();
        entity.setName(request.getName().strip());
        entity.setNormalizedName(entity.getName().toLowerCase(Locale.ROOT));
    }

    @Override
    protected void beforeUpdate(TagGroup entity, TagGroupDTO request, ValidationContext validation) {
        rules.version(request.getExpectedLockVersion(), entity.getLockVersion());
        if (request.getName() == null) request.setName(entity.getName());
        if (request.getCategory() == null) request.setCategory(entity.getCategory());
        if (request.getName().isBlank()) validation.add("name", "Name is required");
        request.setName(request.getName().strip());
        entity.setNormalizedName(request.getName().toLowerCase(Locale.ROOT));
    }

    @Override
    protected void beforeDelete(TagGroup entity) {
        throw new BadRequestException("Use archive to preserve shared tag references");
    }

    @Override
    public TagGroupDTO archive(UUID id, VersionCommand command) {
        var entity = repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Tag group not found"));
        rules.version(command.expectedLockVersion(), entity.getLockVersion());
        entity.setStatus(CatalogStatus.ARCHIVED);
        return mapper.toResponse(repository.saveAndFlush(entity));
    }
}
