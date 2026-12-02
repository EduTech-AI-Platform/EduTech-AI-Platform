package fa.training.courseservice.course_manager.services.training_program;

import fa.training.courseservice.base.crud.CrudAction;
import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.base.BaseMultiCrudServiceImpl;
import fa.training.courseservice.course_manager.dtos.requests.TrainingProgramRequest;
import fa.training.courseservice.course_manager.dtos.responses.TrainingProgramDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingProgramSummaryResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingProgramTopicResponse;
import fa.training.courseservice.course_manager.entites.Topic;
import fa.training.courseservice.course_manager.entites.TrainingProgram;
import fa.training.courseservice.course_manager.entites.TrainingProgramTopic;
import fa.training.courseservice.course_manager.enums.ProgramStatus;
import fa.training.courseservice.course_manager.enums.TopicStatus;
import fa.training.courseservice.course_manager.mapper.TrainingProgramMapper;
import fa.training.courseservice.course_manager.repositories.AcademyBrandRepository;
import fa.training.courseservice.course_manager.repositories.TechnicalGroupRepository;
import fa.training.courseservice.course_manager.repositories.TopicRepository;
import fa.training.courseservice.course_manager.repositories.TopicSessionRepository;
import fa.training.courseservice.course_manager.repositories.TrainingProgramRepository;
import fa.training.courseservice.course_manager.repositories.TrainingProgramTopicRepository;
import fa.training.courseservice.course_manager.utils.TrainingProgramFilter;
import fa.training.courseservice.exception.BadRequestException;
import fa.training.courseservice.exception.ConflictException;
import fa.training.courseservice.exception.ResourceNotFoundException;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TrainingProgramServiceImpl
        extends BaseMultiCrudServiceImpl<
        TrainingProgram,
        Long,
        TrainingProgramRequest,
        TrainingProgramSummaryResponse,
        TrainingProgramDetailResponse,
        TrainingProgramFilter>
        implements TrainingProgramService {

    TrainingProgramMapper trainingProgramMapper;
    TrainingProgramRepository trainingProgramRepository;
    TechnicalGroupRepository technicalGroupRepository;
    AcademyBrandRepository academyBrandRepository;
    TopicRepository topicRepository;
    TopicSessionRepository topicSessionRepository;
    EntityManager entityManager;
    TrainingProgramTopicRepository trainingProgramTopicRepository;

    @Override
    protected BaseCrudRepository<TrainingProgram, Long> getRepository() {
        return trainingProgramRepository;
    }

    @Override
    protected BaseMultiCrudMapper<TrainingProgram, TrainingProgramRequest, TrainingProgramSummaryResponse, TrainingProgramDetailResponse> getMapper() {
        return trainingProgramMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"code", "name", "version"};
    }

    @Override
    public List<TrainingProgramSummaryResponse> getProgramsByStatus(ProgramStatus status) {
        checkPermission(CrudAction.READ);
        return trainingProgramRepository.findByStatusAndIsActiveTrue(status)
                .stream()
                .map(trainingProgramMapper::toSummaryResponse)
                .toList();
    }

    @Override
    public Page<TrainingProgramSummaryResponse> getProgramsByStatus(ProgramStatus status, Pageable pageable) {
        checkPermission(CrudAction.READ);
        return trainingProgramRepository.findByStatusAndIsActiveTrue(status, pageable)
                .map(trainingProgramMapper::toSummaryResponse);
    }

    @Override
    public TrainingProgramDetailResponse cloneProgram(Long sourceId, String newVersion) {
        checkPermission(CrudAction.CREATE);
        if (newVersion == null || newVersion.trim().isEmpty()) {
            throw new BadRequestException("New version is required");
        }
        String trimmedVersion = newVersion.trim();
        TrainingProgram source = trainingProgramRepository.findById(sourceId).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Source training program not found with id: " + sourceId));

        if (trainingProgramRepository.existsByCodeAndVersion(source.getCode(), trimmedVersion)) {
            throw new BadRequestException("Training program with code '" + source.getCode() + "' and version '" + trimmedVersion + "' already exists");
        }

        List<Long> topicIds = source.getProgramTopics() != null
                ? source.getProgramTopics().stream().filter(pt -> Boolean.TRUE.equals(pt.getIsActive())).map(pt -> pt.getTopic().getId()).toList()
                : List.of();

        TrainingProgramRequest request = TrainingProgramRequest.builder()
                .code(source.getCode())
                .version(trimmedVersion)
                .name(source.getName())
                .technicalGroupId(source.getTechnicalGroup() != null ? source.getTechnicalGroup().getId() : null)
                .academyBrandId(source.getAcademyBrand() != null ? source.getAcademyBrand().getId() : null)
                .status(ProgramStatus.DRAFT)
                .sourceProgramId(source.getId())
                .contentLink(source.getContentLink())
                .description(source.getDescription())
                .topicIds(topicIds)
                .build();

        request.setIsActive(true);
        return create(request);
    }

    @Override
    public TrainingProgramDetailResponse changeStatus(Long id, ProgramStatus status) {
        checkPermission(CrudAction.UPDATE);
        TrainingProgram program = trainingProgramRepository.findById(id).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Training program not found with id: " + id));

        if (status == ProgramStatus.ACTIVE) {
            ValidationContext ctx = new ValidationContext();
            validateTopicsForActiveProgram(program, ctx);
            ctx.throwIfErrors();
        }

        program.setStatus(status);
        TrainingProgram saved = trainingProgramRepository.save(program);
        TrainingProgramDetailResponse res = trainingProgramMapper.toDetailResponse(saved);
        enrichDetailResponse(res);
        return res;
    }

    private void validateTopicsForActiveProgram(TrainingProgram program, ValidationContext ctx) {
        if (program.getProgramTopics() == null || program.getProgramTopics().stream().noneMatch(pt -> Boolean.TRUE.equals(pt.getIsActive()))) {
            ctx.add("status", "Cannot activate training program: Program must have at least one topic.");
            return;
        }
        for (TrainingProgramTopic pt : program.getProgramTopics()) {
            if (!Boolean.TRUE.equals(pt.getIsActive())) continue;
            Topic topic = pt.getTopic();
            if (topic == null || topic.getStatus() != TopicStatus.ACTIVE) {
                String topicName = topic != null ? (topic.getCode() + " (" + topic.getVersion() + ")") : "Unknown";
                ctx.add("status", "Cannot activate training program: Topic '" + topicName + "' is not in ACTIVE status.");
            }
        }
    }

    @Override
    public TrainingProgramDetailResponse getById(Long id) {
        TrainingProgramDetailResponse res = super.getById(id);
        enrichDetailResponse(res);
        return res;
    }

    @Override
    public TrainingProgramDetailResponse create(TrainingProgramRequest request) {
        TrainingProgramDetailResponse res = super.create(request);
        enrichDetailResponse(res);
        return res;
    }

    @Override
    public TrainingProgramDetailResponse update(Long id, TrainingProgramRequest request) {
        TrainingProgramDetailResponse res = super.update(id, request);
        enrichDetailResponse(res);
        return res;
    }

    private void enrichDetailResponse(TrainingProgramDetailResponse res) {
        if (res == null) return;
        if (res.getProgramTopics() != null && !res.getProgramTopics().isEmpty()) {
            int totalSessions = 0;
            long totalDurationMinutes = 0;
            for (TrainingProgramTopicResponse topicRes : res.getProgramTopics()) {
                if (topicRes.getTopicId() != null) {
                    var sessions = topicSessionRepository.findByChapter_Topic_IdOrderBySessionNoAsc(topicRes.getTopicId());
                    int sessionCount = (sessions != null && !sessions.isEmpty()) ? sessions.size() : 1;
                    long duration = sessionCount * 240L; // 4 hours per session
                    topicRes.setTotalSessions(sessionCount);
                    topicRes.setTotalDurationMinutes(duration);
                    totalSessions += sessionCount;
                    totalDurationMinutes += duration;
                }
            }
            res.setTotalTopics(res.getProgramTopics().size());
            res.setTotalSessions(totalSessions);
            res.setTotalDurationMinutes(totalDurationMinutes);
        } else {
            res.setTotalTopics(0);
            res.setTotalSessions(0);
            res.setTotalDurationMinutes(0L);
        }
    }

    @Override
    protected void beforeCreate(TrainingProgram entity, TrainingProgramRequest request, ValidationContext ctx) {
        if (trainingProgramRepository.existsByCodeAndVersion(request.getCode(), request.getVersion())) {
            ctx.add("version", "Training program with code '" + request.getCode() + "' and version '" + request.getVersion() + "' already exists");
        }

        if (request.getTechnicalGroupId() != null) {
            technicalGroupRepository.findById(request.getTechnicalGroupId()).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                    .ifPresentOrElse(
                            entity::setTechnicalGroup,
                            () -> ctx.add("technicalGroupId", "Technical group not found with id: " + request.getTechnicalGroupId())
                    );
        } else {
            ctx.add("technicalGroupId", "Technical group is required");
        }

        if (request.getAcademyBrandId() != null) {
            academyBrandRepository.findById(request.getAcademyBrandId()).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                    .ifPresentOrElse(
                            entity::setAcademyBrand,
                            () -> ctx.add("academyBrandId", "Academy brand not found with id: " + request.getAcademyBrandId())
                    );
        }

        TrainingProgram sourceProgram = null;
        if (request.getSourceProgramId() != null) {
            sourceProgram = trainingProgramRepository.findById(request.getSourceProgramId()).filter(e -> Boolean.TRUE.equals(e.getIsActive())).orElse(null);
            if (sourceProgram != null) {
                entity.setSourceProgram(sourceProgram);
            } else {
                ctx.add("sourceProgramId", "Source program not found with id: " + request.getSourceProgramId());
            }
        }

        if (entity.getStatus() == null) {
            entity.setStatus(ProgramStatus.DRAFT);
        }

        if (request.getTopicIds() != null && !request.getTopicIds().isEmpty()) {
            entity.getProgramTopics().clear();
            syncTopics(entity, request.getTopicIds());
        } else if (sourceProgram != null && sourceProgram.getProgramTopics() != null && !sourceProgram.getProgramTopics().isEmpty()) {
            int order = 1;
            for (TrainingProgramTopic spt : sourceProgram.getProgramTopics()) {
                if (!Boolean.TRUE.equals(spt.getIsActive())) continue;
                TrainingProgramTopic tpt = TrainingProgramTopic.builder()
                        .trainingProgram(entity)
                        .topic(spt.getTopic())
                        .displayOrder(order++)
                        .build();
                entity.getProgramTopics().add(tpt);
            }
        }

        if (entity.getStatus() == ProgramStatus.ACTIVE) {
            validateTopicsForActiveProgram(entity, ctx);
        }
    }

    @Override
    protected void beforeUpdate(TrainingProgram entity, TrainingProgramRequest request, ValidationContext ctx) {
        if (entity.getStatus() == ProgramStatus.ACTIVE) {
            ctx.add("status", "Active training program version cannot be modified. Please clone to create a new version.");
            return;
        }

        // 1. Optimistic Locking check: compare request.rowVersion with current entity.rowVersion
        if (request.getRowVersion() == null) {
            throw new BadRequestException("rowVersion is required for update");
        }
        if (!Objects.equals(entity.getRowVersion(), request.getRowVersion())) {
            throw new ConflictException("Training program has been modified by another user. Please reload and try again.");
        }

        // 2. Force rowVersion increment on TrainingProgram even when only child topic sequence/items change
        entityManager.lock(entity, LockModeType.OPTIMISTIC_FORCE_INCREMENT);

        String code = request.getCode() != null ? request.getCode() : entity.getCode();
        String version = request.getVersion() != null ? request.getVersion() : entity.getVersion();

        if (trainingProgramRepository.existsByCodeAndVersionAndIdNot(code, version, entity.getId())) {
            ctx.add("version", "Training program with code '" + code + "' and version '" + version + "' already exists");
        }

        if (request.getTechnicalGroupId() != null) {
            Long currentTgId = entity.getTechnicalGroup() != null ? entity.getTechnicalGroup().getId() : null;
            if (!request.getTechnicalGroupId().equals(currentTgId)) {
                technicalGroupRepository.findById(request.getTechnicalGroupId()).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                        .ifPresentOrElse(
                                entity::setTechnicalGroup,
                                () -> ctx.add("technicalGroupId", "Technical group not found with id: " + request.getTechnicalGroupId())
                        );
            }
        }

        if (request.getAcademyBrandId() != null) {
            Long currentBrandId = entity.getAcademyBrand() != null ? entity.getAcademyBrand().getId() : null;
            if (!request.getAcademyBrandId().equals(currentBrandId)) {
                academyBrandRepository.findById(request.getAcademyBrandId()).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                        .ifPresentOrElse(
                                entity::setAcademyBrand,
                                () -> ctx.add("academyBrandId", "Academy brand not found with id: " + request.getAcademyBrandId())
                        );
            }
        }

        if (request.getSourceProgramId() != null) {
            Long currentSourceId = entity.getSourceProgram() != null ? entity.getSourceProgram().getId() : null;
            if (!request.getSourceProgramId().equals(currentSourceId)) {
                trainingProgramRepository.findById(request.getSourceProgramId()).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                        .ifPresentOrElse(
                                entity::setSourceProgram,
                                () -> ctx.add("sourceProgramId", "Source program not found with id: " + request.getSourceProgramId())
                        );
            }
        }

        if (request.getStatus() != null) {
            entity.setStatus(request.getStatus());
        }

        if (request.getTopicIds() != null) {
            syncTopics(entity, request.getTopicIds());
        }
    }

    @Override
    protected void afterUpdate(TrainingProgram entity, TrainingProgramRequest request) {
        // Flush changes to DB so Hibernate triggers version bump before mapping to response DTO
        trainingProgramRepository.flush();
    }

    @Override
    protected void beforeDelete(TrainingProgram entity) {
        entity.getProgramTopics().forEach(link -> link.setIsActive(false));
    }

    private void syncTopics(TrainingProgram program, List<Long> topicIds) {
        if (topicIds == null) return;

        // Reject duplicate topic ids from request
        if (new HashSet<>(topicIds).size() != topicIds.size()) {
            throw new BadRequestException("Duplicate topics in request.");
        }

        List<TrainingProgramTopic> existing = program.getId() == null ? program.getProgramTopics()
                : trainingProgramTopicRepository.findByTrainingProgramId(program.getId());
        Map<Long, TrainingProgramTopic> existingByTopicId = existing.stream()
                .filter(pt -> pt.getTopic() != null && pt.getTopic().getId() != null)
                .collect(Collectors.toMap(
                        pt -> pt.getTopic().getId(),
                        pt -> pt,
                        (a, b) -> a,
                        LinkedHashMap::new
                ));

        program.getProgramTopics().removeIf(pt -> {
            boolean removed = pt.getTopic() == null || !topicIds.contains(pt.getTopic().getId());
            if (removed) pt.setIsActive(false);
            return removed;
        });

        // Reuse existing rows, insert only new topics, recalculate order 1..n
        for (int i = 0; i < topicIds.size(); i++) {
            Long topicId = topicIds.get(i);
            Topic topic = topicRepository.findById(topicId).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                    .orElseThrow(() -> new ResourceNotFoundException("Topic not found with id: " + topicId));
            TrainingProgramTopic pt = existingByTopicId.get(topicId);
            if (pt == null) {
                pt = TrainingProgramTopic.builder().trainingProgram(program).topic(topic).build();
            }
            pt.setIsActive(true);
            pt.setDisplayOrder(i + 1);
            if (!program.getProgramTopics().contains(pt)) program.getProgramTopics().add(pt);
        }
        program.getProgramTopics().sort(Comparator.comparing(TrainingProgramTopic::getDisplayOrder));
    }
}
