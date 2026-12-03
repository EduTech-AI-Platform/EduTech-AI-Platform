package fa.training.courseservice.course_manager.services.topic;

import java.util.Optional;

import fa.training.courseservice.base.crud.CrudAction;
import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.base.BaseMultiCrudServiceImpl;
import fa.training.courseservice.course_manager.dtos.requests.TopicAssessmentRequest;
import fa.training.courseservice.course_manager.dtos.requests.TopicRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TopicSummaryResponse;
import fa.training.courseservice.course_manager.entites.AssessmentType;
import fa.training.courseservice.course_manager.entites.TechnicalGroup;
import fa.training.courseservice.course_manager.entites.Topic;
import fa.training.courseservice.course_manager.entites.TopicActivity;
import fa.training.courseservice.course_manager.entites.TopicAssessment;
import fa.training.courseservice.course_manager.entites.TopicChapter;
import fa.training.courseservice.course_manager.entites.TopicSession;
import fa.training.courseservice.course_manager.enums.TopicStatus;
import fa.training.courseservice.course_manager.mapper.TopicMapper;
import fa.training.courseservice.course_manager.repositories.AssessmentTypeRepository;
import fa.training.courseservice.course_manager.repositories.ClassTopicRepository;
import fa.training.courseservice.course_manager.repositories.TechnicalGroupRepository;
import fa.training.courseservice.course_manager.repositories.TopicActivityRepository;
import fa.training.courseservice.course_manager.repositories.TopicAssessmentRepository;
import fa.training.courseservice.course_manager.repositories.TopicChapterRepository;
import fa.training.courseservice.course_manager.repositories.TopicRepository;
import fa.training.courseservice.course_manager.repositories.TopicSessionRepository;
import fa.training.courseservice.course_manager.repositories.TrainingProgramTopicRepository;
import fa.training.courseservice.course_manager.services.topic_assessment.TopicAssessmentValidator;
import fa.training.courseservice.course_manager.utils.TopicFilter;
import fa.training.courseservice.exception.BadRequestException;
import fa.training.courseservice.exception.ResourceNotFoundException;
import fa.training.courseservice.course_manager.dtos.responses.TopicImportResponse;
import fa.training.courseservice.course_manager.entites.DeliveryType;
import fa.training.courseservice.course_manager.entites.TrainingFormat;
import fa.training.courseservice.course_manager.repositories.DeliveryTypeRepository;
import fa.training.courseservice.course_manager.repositories.TrainingFormatRepository;
import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;
import fa.training.courseservice.usermanagement.integration.UserDirectoryClient;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import fa.training.courseservice.course_manager.dtos.requests.TopicOutlineReorderRequest;
import fa.training.courseservice.course_manager.dtos.responses.TopicChapterTreeResponse;
import fa.training.courseservice.course_manager.services.topic_chapter.TopicChapterService;
import fa.training.courseservice.course_manager.services.topic_session.TopicSessionService;

import lombok.extern.slf4j.Slf4j;

@Slf4j
@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TopicServiceImpl
        extends BaseMultiCrudServiceImpl<Topic, Long, TopicRequest, TopicSummaryResponse, TopicDetailResponse, TopicFilter>
        implements TopicService {

    TopicMapper topicMapper;
    TopicRepository topicRepository;
    TechnicalGroupRepository technicalGroupRepository;
    TopicAssessmentRepository topicAssessmentRepository;
    TopicAssessmentValidator topicAssessmentValidator;
    AssessmentTypeRepository assessmentTypeRepository;
    TopicChapterRepository topicChapterRepository;
    TopicSessionRepository topicSessionRepository;
    TopicActivityRepository topicActivityRepository;
    TrainingProgramTopicRepository trainingProgramTopicRepository;
    ClassTopicRepository classTopicRepository;
    UserDirectoryClient userDirectoryClient;
    TopicChapterService topicChapterService;
    TopicSessionService topicSessionService;
    DeliveryTypeRepository deliveryTypeRepository;
    TrainingFormatRepository trainingFormatRepository;

    @Override
    protected BaseCrudRepository<Topic, Long> getRepository() {
        return topicRepository;
    }

    @Override
    protected BaseMultiCrudMapper<Topic, TopicRequest, TopicSummaryResponse, TopicDetailResponse> getMapper() {
        return topicMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"code", "name", "version"};
    }

    @Override
    public List<TopicSummaryResponse> getTopicsByStatus(TopicStatus status) {
        checkPermission(CrudAction.READ);
        return topicRepository.findByStatusAndIsActiveTrue(status)
                .stream()
                .map(topicMapper::toSummaryResponse)
                .toList();
    }

    @Override
    public Page<TopicSummaryResponse> getTopicsByStatus(TopicStatus status, Pageable pageable) {
        checkPermission(CrudAction.READ);
        return topicRepository.findByStatusAndIsActiveTrue(status, pageable)
                .map(topicMapper::toSummaryResponse);
    }

    @Override
    public TopicDetailResponse changeStatus(Long id, TopicStatus status) {
        checkPermission(CrudAction.UPDATE);
        Topic topic = topicRepository.findById(id).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Topic not found with id: " + id));

        if (status == TopicStatus.ACTIVE) {
            ValidationContext ctx = new ValidationContext();
            validateAssessmentWeightsForActive(id, ctx);
            ctx.throwIfErrors();
        }

        topic.setStatus(status);
        Topic saved = topicRepository.save(topic);
        return topicMapper.toDetailResponse(saved);
    }

    @Override
    public TopicDetailResponse cloneTopic(Long sourceId, String newVersion) {
        checkPermission(CrudAction.CREATE);
        if (newVersion == null || newVersion.trim().isEmpty()) {
            throw new BadRequestException("New version is required");
        }
        String trimmedVersion = newVersion.trim();

        Topic source = topicRepository.findById(sourceId).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Source topic not found with id: " + sourceId));

        if (topicRepository.existsByCodeAndVersion(source.getCode(), trimmedVersion)) {
            throw new BadRequestException("Topic with code '" + source.getCode() + "' and version '" + trimmedVersion + "' already exists");
        }

        Topic newTopic = Topic.builder()
                .code(source.getCode())
                .version(trimmedVersion)
                .name(source.getName())
                .technicalGroup(source.getTechnicalGroup())
                .status(TopicStatus.DRAFT)
                .sourceTopic(source)
                .trainingAudience(source.getTrainingAudience())
                .courseObjectives(source.getCourseObjectives())
                .topicOutline(source.getTopicOutline())
                .textbook(source.getTextbook())
                .referenceMaterials(source.getReferenceMaterials())
                .technicalRequirements(source.getTechnicalRequirements())
                .passingScore(source.getPassingScore())
                .passCriteriaNote(source.getPassCriteriaNote())
                .maxRetakeCount(source.getMaxRetakeCount())
                .retakeScoreCap(source.getRetakeScoreCap())
                .traineePrinciples(source.getTraineePrinciples())
                .trainerPrinciples(source.getTrainerPrinciples())
                .trainingPrinciples(source.getTrainingPrinciples())
                .markingPrinciples(source.getMarkingPrinciples())
                .waiverCriteria(source.getWaiverCriteria())
                .otherPrinciples(source.getOtherPrinciples())
                .isActive(source.getIsActive() != null ? source.getIsActive() : true)
                .build();

        Topic savedTopic = topicRepository.save(newTopic);

        // Clone assessment scheme components
        List<TopicAssessment> sourceAssessments = topicAssessmentRepository.findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(source.getId());
        if (sourceAssessments != null && !sourceAssessments.isEmpty()) {
            for (TopicAssessment sa : sourceAssessments) {
                TopicAssessment clonedAssessment = TopicAssessment.builder()
                        .topic(savedTopic)
                        .assessmentType(sa.getAssessmentType())
                        .quantity(sa.getQuantity())
                        .weightPercent(sa.getWeightPercent())
                        .orderNo(sa.getOrderNo())
                        .note(sa.getNote())
                        .isActive(Boolean.TRUE.equals(sa.getIsActive()))
                        .build();
                topicAssessmentRepository.save(clonedAssessment);
            }
        }

        // Clone chapters and sessions if present
        List<TopicChapter> sourceChapters = topicChapterRepository.findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(source.getId());
        if (sourceChapters != null && !sourceChapters.isEmpty()) {
            for (TopicChapter sc : sourceChapters) {
                TopicChapter clonedChapter = TopicChapter.builder()
                        .topic(savedTopic)
                        .orderNo(sc.getOrderNo())
                        .name(sc.getName())
                        .build();
                TopicChapter savedChapter = topicChapterRepository.save(clonedChapter);

                List<TopicSession> sourceSessions = topicSessionRepository.findByChapterIdOrderBySessionNoAsc(sc.getId());
                if (sourceSessions != null && !sourceSessions.isEmpty()) {
                    for (TopicSession ss : sourceSessions) {
                        TopicSession clonedSession = TopicSession.builder()
                                .chapter(savedChapter)
                                .sessionNo(ss.getSessionNo())
                                .content(ss.getContent())
                                .note(ss.getNote())
                                .build();
                        TopicSession savedSession = topicSessionRepository.save(clonedSession);

                        List<TopicActivity> sourceActivities = topicActivityRepository.findBySessionIdOrderByOrderNoAsc(ss.getId());
                        if (sourceActivities != null && !sourceActivities.isEmpty()) {
                            for (TopicActivity sa : sourceActivities) {
                                TopicActivity clonedActivity = TopicActivity.builder()
                                        .session(savedSession)
                                        .orderNo(sa.getOrderNo())
                                        .content(sa.getContent())
                                        .learningObjectives(sa.getLearningObjectives())
                                        .deliveryType(sa.getDeliveryType())
                                        .trainingFormat(sa.getTrainingFormat())
                                        .durationMinutes(sa.getDurationMinutes())
                                        .materialsNote(sa.getMaterialsNote())
                                        .isActive(sa.getIsActive() != null ? sa.getIsActive() : true)
                                        .build();
                                topicActivityRepository.save(clonedActivity);
                            }
                        }
                    }
                }
            }
        }

        return topicMapper.toDetailResponse(savedTopic);
    }

    @Override
    public byte[] exportTopicSyllabus(Long topicId) {
        checkPermission(CrudAction.READ);
        Topic topic = topicRepository.findById(topicId).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Topic not found with id: " + topicId));

        List<TopicAssessment> assessments = topicAssessmentRepository.findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(topicId);
        List<TopicChapter> chapters = topicChapterRepository.findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(topicId);
        List<TopicSession> sessions = topicSessionRepository.findByChapter_Topic_IdOrderBySessionNoAsc(topicId);
        List<TopicActivity> activities = topicActivityRepository.findAllByTopicId(topicId);

        Map<Long, List<TopicSession>> sessionsByChapterId = new LinkedHashMap<>();
        if (sessions != null) {
            for (TopicSession session : sessions) {
                if (session.getChapter() != null && session.getChapter().getId() != null) {
                    sessionsByChapterId.computeIfAbsent(session.getChapter().getId(), k -> new ArrayList<>()).add(session);
                }
            }
        }

        Map<Long, List<TopicActivity>> activitiesBySessionId = new LinkedHashMap<>();
        if (activities != null) {
            for (TopicActivity activity : activities) {
                if (activity.getSession() != null && activity.getSession().getId() != null) {
                    activitiesBySessionId.computeIfAbsent(activity.getSession().getId(), k -> new ArrayList<>()).add(activity);
                }
            }
        }

        List<TechnicalGroup> technicalGroups = technicalGroupRepository.findAll();

        UserDirectoryClient.UserSummary creator = null;
        if (topic.getCreatedBy() != null) {
            creator = userDirectoryClient.findUserById(topic.getCreatedBy()).orElse(null);
        }

        return TopicExcelExporter.exportToExcel(
                topic,
                assessments,
                chapters,
                sessionsByChapterId,
                activitiesBySessionId,
                technicalGroups,
                creator
        );
    }

    @Override
    protected void beforeCreate(Topic entity, TopicRequest request, ValidationContext ctx) {
        if (topicRepository.existsByCodeAndVersion(request.getCode(), request.getVersion())) {
            ctx.add("version", "Topic with code '" + request.getCode() + "' and version '" + request.getVersion() + "' already exists");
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

        // Created topic is always an original version; sourceTopic is only assigned via cloneTopic
        entity.setSourceTopic(null);

        if (entity.getStatus() == null) {
            entity.setStatus(TopicStatus.DRAFT);
        }

        validateScores(request, ctx);

        // Validate assessment schemes if provided in request
        if (request.getAssessmentSchemes() != null && !request.getAssessmentSchemes().isEmpty()) {
            topicAssessmentValidator.validateAssessmentWeights(request.getAssessmentSchemes());
        }

        // Rule: Khi Topic ở trạng thái ACTIVE, tổng weightPercent phải bằng 100
        if (entity.getStatus() == TopicStatus.ACTIVE) {
            if (request.getAssessmentSchemes() != null && !request.getAssessmentSchemes().isEmpty()) {
                topicAssessmentValidator.validateAssessmentWeights(request.getAssessmentSchemes());
            } else {
                validateAssessmentWeightsForActive(entity.getId(), ctx);
            }
        }
    }

    @Override
    protected void afterCreate(Topic entity, TopicRequest request) {
        if (request.getAssessmentSchemes() != null && !request.getAssessmentSchemes().isEmpty()) {
            saveAssessmentComponents(entity, request.getAssessmentSchemes());
        }
    }

    @Override
    protected void beforeUpdate(Topic entity, TopicRequest request, ValidationContext ctx) {
        if (entity.getStatus() != TopicStatus.DRAFT) {
            ctx.add("status", "Active topic version cannot be modified. Only DRAFT topic version can be modified. Current status is " + entity.getStatus() + ".");
            return;
        }

        validateScores(request, ctx);

        String code = request.getCode() != null ? request.getCode() : entity.getCode();
        String version = request.getVersion() != null ? request.getVersion() : entity.getVersion();

        if (topicRepository.existsByCodeAndVersionAndIdNot(code, version, entity.getId())) {
            ctx.add("version", "Topic with code '" + code + "' and version '" + version + "' already exists");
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

        // Validate assessment schemes if provided in request
        if (request.getAssessmentSchemes() != null && !request.getAssessmentSchemes().isEmpty()) {
            topicAssessmentValidator.validateAssessmentWeights(request.getAssessmentSchemes());
        }

        // Rule: Khi chuyển Topic sang ACTIVE, service kiểm tra tổng trọng số bằng 100
        TopicStatus targetStatus = request.getStatus() != null ? request.getStatus() : entity.getStatus();
        if (targetStatus == TopicStatus.ACTIVE) {
            if (request.getAssessmentSchemes() != null && !request.getAssessmentSchemes().isEmpty()) {
                topicAssessmentValidator.validateAssessmentWeights(request.getAssessmentSchemes());
            } else {
                validateAssessmentWeightsForActive(entity.getId(), ctx);
            }
        }
    }

    @Override
    protected void afterUpdate(Topic entity, TopicRequest request) {
        if (request.getAssessmentSchemes() != null && !request.getAssessmentSchemes().isEmpty()) {
            List<TopicAssessment> existing = topicAssessmentRepository.findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(entity.getId());
            existing.forEach(item -> item.setIsActive(false));
            topicAssessmentRepository.saveAll(existing);
            topicAssessmentRepository.flush();
            saveAssessmentComponents(entity, request.getAssessmentSchemes());
        }
    }

    private void validateAssessmentWeightsForActive(Long topicId, ValidationContext ctx) {
        if (topicId == null) {
            ctx.add("status", "Cannot create topic directly as Active: A topic must have assessment schemes totaling 100% to be activated (Rule 5). Please create the topic as Draft first, then add Assessment Schemes.");
            return;
        }

        BigDecimal totalWeight = topicAssessmentRepository.sumWeightPercentByTopicId(topicId);
        if (totalWeight == null || totalWeight.compareTo(BigDecimal.valueOf(100)) != 0) {
            String currentStr = totalWeight == null ? "0" : totalWeight.stripTrailingZeros().toPlainString();
            ctx.add("status", "Cannot activate topic: Total assessment weight must equal 100% (Rule 5: current is " + currentStr + "%)");
        }
    }

    private void saveAssessmentComponents(Topic topic, List<TopicAssessmentRequest> components) {
        int order = 1;
        for (TopicAssessmentRequest req : components) {
            if (req.getAssessmentTypeId() == null) {
                throw new BadRequestException("Assessment type ID is required");
            }
            AssessmentType type = assessmentTypeRepository.findById(req.getAssessmentTypeId()).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                    .orElseThrow(() -> new BadRequestException("Assessment type not found with id: " + req.getAssessmentTypeId()));

            TopicAssessment assessment = topicAssessmentRepository
                    .findByTopicIdAndAssessmentTypeId(topic.getId(), type.getId()).orElseGet(TopicAssessment::new);
            assessment.setTopic(topic);
            assessment.setAssessmentType(type);
            assessment.setQuantity(req.getQuantity() != null ? req.getQuantity() : 1);
            assessment.setWeightPercent(req.getWeightPercent());
            assessment.setOrderNo(req.getOrderNo() != null ? req.getOrderNo() : order);
            assessment.setNote(req.getNote());
            assessment.setIsActive(true);
            topicAssessmentRepository.save(assessment);
            order++;
        }
    }

    @Override
    protected void beforeDelete(Topic entity) {
        if (trainingProgramTopicRepository.existsByTopicIdAndIsActiveTrueAndTrainingProgramIsActiveTrue(entity.getId())) {
            throw new BadRequestException("Cannot delete topic: It is currently used in a Training Program.");
        }

        if (classTopicRepository.existsByTopicIdAndIsActiveTrueAndTrainingClassIsActiveTrue(entity.getId())) {
            throw new BadRequestException("Cannot delete topic: It is currently used in an active Class.");
        }

        // Soft delete keeps source IDs and clone provenance intact.

        // 2. Cascade delete syllabus: activities -> sessions -> chapters
        List<TopicChapter> chapters = topicChapterRepository.findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(entity.getId());
        if (chapters != null && !chapters.isEmpty()) {
            for (TopicChapter chapter : chapters) {
                List<TopicSession> sessions = topicSessionRepository.findByChapterIdOrderBySessionNoAsc(chapter.getId());
                if (sessions != null && !sessions.isEmpty()) {
                    for (TopicSession session : sessions) {
                        List<TopicActivity> activities = topicActivityRepository.findBySessionIdOrderByOrderNoAsc(session.getId());
                        if (activities != null && !activities.isEmpty()) {
                            activities.forEach(item -> item.setIsActive(false));
                            topicActivityRepository.saveAll(activities);
                        }
                    }
                    sessions.forEach(item -> item.setIsActive(false));
                    topicSessionRepository.saveAll(sessions);
                }
            }
            chapters.forEach(item -> item.setIsActive(false));
            topicChapterRepository.saveAll(chapters);
        }

        // 3. Cascade delete assessments
        List<TopicAssessment> assessments = topicAssessmentRepository.findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(entity.getId());
        if (assessments != null && !assessments.isEmpty()) {
            assessments.forEach(item -> item.setIsActive(false));
            topicAssessmentRepository.saveAll(assessments);
        }
    }

    @Override
    public List<TopicChapterTreeResponse> reorderOutline(Long topicId, TopicOutlineReorderRequest request) {
        checkPermission(CrudAction.UPDATE);
        Topic topic = topicRepository.findById(topicId).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Topic not found with id: " + topicId));

        if (topic.getStatus() != TopicStatus.DRAFT) {
            throw new BadRequestException("Only DRAFT topic version can be reordered");
        }

        if (request == null || request.getChapters() == null) {
            throw new BadRequestException("Request body and chapters list cannot be null");
        }

        // 1. Fetch DB state
        List<TopicChapter> dbChapters = topicChapterRepository.findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(topicId);
        List<TopicSession> dbSessions = topicSessionRepository.findByChapter_Topic_IdOrderBySessionNoAsc(topicId);
        List<TopicActivity> dbActivities = topicActivityRepository.findAllByTopicId(topicId);

        // 2. Validate Chapters
        if (request.getChapters().size() != dbChapters.size()) {
            throw new BadRequestException("Chapter count mismatch. Expected " + dbChapters.size() + " but got " + request.getChapters().size());
        }
        for (int i = 0; i < dbChapters.size(); i++) {
            TopicOutlineReorderRequest.ChapterOrder reqChapter = request.getChapters().get(i);
            if (reqChapter == null || reqChapter.getChapterId() == null || !reqChapter.getChapterId().equals(dbChapters.get(i).getId())) {
                throw new BadRequestException("Chapters must match the existing chapter order and IDs");
            }
        }

        // 3. Validate Sessions
        Map<Long, TopicSession> dbSessionMap = dbSessions.stream()
                .collect(Collectors.toMap(TopicSession::getId, Function.identity()));
        Set<Long> reqSessionIds = new HashSet<>();
        for (TopicOutlineReorderRequest.ChapterOrder co : request.getChapters()) {
            if (co.getSessions() != null) {
                for (TopicOutlineReorderRequest.SessionOrder so : co.getSessions()) {
                    if (so == null || so.getSessionId() == null) {
                        throw new BadRequestException("Session ID cannot be null");
                    }
                    if (!reqSessionIds.add(so.getSessionId())) {
                        throw new BadRequestException("Duplicate session ID in request: " + so.getSessionId());
                    }
                }
            }
        }
        if (reqSessionIds.size() != dbSessions.size() || !reqSessionIds.equals(dbSessionMap.keySet())) {
            throw new BadRequestException("Session list mismatch with topic sessions");
        }

        // 4. Validate Activities
        Map<Long, TopicActivity> dbActivityMap = dbActivities.stream()
                .collect(Collectors.toMap(TopicActivity::getId, Function.identity()));
        Set<Long> reqActivityIds = new HashSet<>();
        for (TopicOutlineReorderRequest.ChapterOrder co : request.getChapters()) {
            if (co.getSessions() != null) {
                for (TopicOutlineReorderRequest.SessionOrder so : co.getSessions()) {
                    if (so.getActivityIds() != null) {
                        for (Long actId : so.getActivityIds()) {
                            if (actId == null) {
                                throw new BadRequestException("Activity ID cannot be null");
                            }
                            if (!reqActivityIds.add(actId)) {
                                throw new BadRequestException("Duplicate activity ID in request: " + actId);
                            }
                        }
                    }
                }
            }
        }
        if (reqActivityIds.size() != dbActivities.size() || !reqActivityIds.equals(dbActivityMap.keySet())) {
            throw new BadRequestException("Activity list mismatch with topic activities");
        }

        // 5. Apply re-parenting and re-sequencing
        int globalSessionNo = 1;
        List<TopicSession> sessionsToSave = new ArrayList<>();
        List<TopicActivity> activitiesToSave = new ArrayList<>();

        Map<Long, TopicChapter> dbChapterMap = dbChapters.stream()
                .collect(Collectors.toMap(TopicChapter::getId, Function.identity()));

        for (TopicOutlineReorderRequest.ChapterOrder co : request.getChapters()) {
            TopicChapter chapter = dbChapterMap.get(co.getChapterId());
            if (co.getSessions() != null) {
                int sessionOrderInChapter = 1;
                for (TopicOutlineReorderRequest.SessionOrder so : co.getSessions()) {
                    TopicSession session = dbSessionMap.get(so.getSessionId());
                    session.setChapter(chapter);
                    session.setOrderNo(sessionOrderInChapter++);
                    session.setSessionNo(globalSessionNo++);
                    sessionsToSave.add(session);

                    if (so.getActivityIds() != null) {
                        int activityOrderInSession = 1;
                        for (Long actId : so.getActivityIds()) {
                            TopicActivity activity = dbActivityMap.get(actId);
                            activity.setSession(session);
                            activity.setOrderNo(activityOrderInSession++);
                            activitiesToSave.add(activity);
                        }
                    }
                }
            }
        }

        topicSessionRepository.saveAll(sessionsToSave);
        topicActivityRepository.saveAll(activitiesToSave);
        topicSessionRepository.flush();
        topicActivityRepository.flush();

        return topicChapterService.getTreeByTopicId(topicId);
    }

    @Override
    public void resequenceTopicSessionNumbers(Long topicId) {
        topicSessionService.resequenceTopicSessionNumbers(topicId);
    }

    @Override
    @Transactional
    public TopicImportResponse importTopicSyllabus(MultipartFile file, boolean overwrite) {
        checkPermission(CrudAction.CREATE);

        if (file == null || file.isEmpty()) {
            throw new BadRequestException("Please select an Excel file to import.");
        }

        String filename = file.getOriginalFilename();
        if (filename == null || (!filename.toLowerCase().endsWith(".xlsx") && !filename.toLowerCase().endsWith(".xls"))) {
            throw new BadRequestException("Invalid file format. Only Excel files (.xlsx) are supported.");
        }

        TopicExcelImporter.ParsedTopicSyllabus parsed;
        try {
            parsed = TopicExcelImporter.parse(file.getInputStream());
        } catch (IOException e) {
            log.error("Failed to read uploaded topic excel file", e);
            throw new BadRequestException("Could not read uploaded Excel file: " + e.getMessage());
        }

        // 1. Resolve Technical Group
        TechnicalGroup technicalGroup = null;
        if (parsed.getTechnicalGroupName() != null && !parsed.getTechnicalGroupName().isBlank()) {
            String tgName = parsed.getTechnicalGroupName().trim();
            technicalGroup = technicalGroupRepository.findAll().stream()
                    .filter(group -> Boolean.TRUE.equals(group.getIsActive()))
                    .filter(tg -> (tg.getName() != null && tg.getName().trim().equalsIgnoreCase(tgName))
                               || (tg.getCode() != null && tg.getCode().trim().equalsIgnoreCase(tgName)))
                    .findFirst()
                    .orElse(null);
        }
        if (technicalGroup == null) {
            List<TechnicalGroup> allTgs = technicalGroupRepository.findAll().stream()
                    .filter(group -> Boolean.TRUE.equals(group.getIsActive())).toList();
            if (allTgs.isEmpty()) {
                throw new BadRequestException("No technical groups found in the system to assign topic.");
            }
            if (parsed.getTechnicalGroupName() != null && !parsed.getTechnicalGroupName().isBlank()) {
                throw new BadRequestException("Technical group '" + parsed.getTechnicalGroupName() + "' not found in system.");
            }
            technicalGroup = allTgs.get(0);
        }

        // 2. Resolve or Validate Topic Code & Version
        String code = parsed.getCode().trim();
        String version = parsed.getVersion().trim();

        Optional<Topic> existingOpt = topicRepository.findByCodeAndVersion(code, version);
        Topic topic;
        if (existingOpt.isPresent()) {
            Topic existing = existingOpt.get();
            if (!Boolean.TRUE.equals(existing.getIsActive())) {
                throw new BadRequestException("Cannot overwrite a deleted topic. Please use another topic version.");
            }
            if (existing.getStatus() != TopicStatus.DRAFT) {
                throw new BadRequestException("Topic '" + code + "' version '" + version +
                        "' is already in " + existing.getStatus() + " status. Overwrite is not allowed. Please update the version in the Excel file.");
            }
            if (!overwrite) {
                throw new BadRequestException("Topic '" + code + "' version '" + version +
                        "' already exists in DRAFT status. Enable 'overwrite' to replace its content.");
            }
            // Overwrite: clear existing outline and assessments
            topic = existing;
            clearExistingTopicContent(topic.getId());
        } else {
            topic = new Topic();
            topic.setCode(code);
            topic.setVersion(version);
            topic.setStatus(TopicStatus.DRAFT);
        }

        // Update topic fields
        topic.setName(parsed.getName());
        topic.setTechnicalGroup(technicalGroup);
        topic.setTrainingAudience(parsed.getTrainingAudience());
        topic.setCourseObjectives(parsed.getCourseObjectives());
        topic.setTopicOutline(parsed.getTopicOutline());
        topic.setTextbook(parsed.getTextbook());
        topic.setReferenceMaterials(parsed.getReferenceMaterials());
        topic.setTechnicalRequirements(parsed.getTechnicalRequirements());

        topic.setPassingScore(parsed.getPassingScore());
        topic.setPassCriteriaNote(parsed.getPassCriteriaNote());
        topic.setMaxRetakeCount(parsed.getMaxRetakeCount() != null ? parsed.getMaxRetakeCount() : 1);
        topic.setRetakeScoreCap(parsed.getRetakeScoreCap());

        topic.setTraineePrinciples(parsed.getTraineePrinciples());
        topic.setTrainerPrinciples(parsed.getTrainerPrinciples());
        topic.setTrainingPrinciples(parsed.getTrainingPrinciples());
        topic.setMarkingPrinciples(parsed.getMarkingPrinciples());
        topic.setWaiverCriteria(parsed.getWaiverCriteria());
        topic.setOtherPrinciples(parsed.getOtherPrinciples());

        Topic savedTopic = topicRepository.save(topic);

        // 3. Save Assessments
        Map<String, AssessmentType> assessmentTypeMap = assessmentTypeRepository.findAll().stream()
                .filter(type -> Boolean.TRUE.equals(type.getIsActive()))
                .collect(Collectors.toMap(
                        at -> at.getName().toLowerCase().trim(),
                        Function.identity(),
                        (a, b) -> a
                ));

        int assessmentCount = 0;
        BigDecimal totalWeight = BigDecimal.ZERO;
        List<TopicAssessment> assessmentsToSave = new ArrayList<>();
        for (TopicExcelImporter.ParsedAssessmentItem item : parsed.getAssessments()) {
            if (item.getAssessmentTypeName() == null || item.getAssessmentTypeName().isBlank()) continue;
            String typeKey = item.getAssessmentTypeName().toLowerCase().trim();
            AssessmentType at = assessmentTypeMap.get(typeKey);
            if (at == null) {
                at = assessmentTypeRepository.findByCode(item.getAssessmentTypeName())
                        .filter(type -> Boolean.TRUE.equals(type.getIsActive())).orElse(null);
            }
            if (at == null) {
                parsed.getWarnings().add("Assessment type '" + item.getAssessmentTypeName() + "' not found. Skipped.");
                continue;
            }

            TopicAssessment ta = topicAssessmentRepository
                    .findByTopicIdAndAssessmentTypeId(savedTopic.getId(), at.getId()).orElseGet(TopicAssessment::new);
            ta.setTopic(savedTopic);
            ta.setAssessmentType(at);
            ta.setOrderNo(item.getOrderNo() != null ? item.getOrderNo() : (assessmentCount + 1));
            ta.setQuantity(item.getQuantity() != null && item.getQuantity() > 0 ? item.getQuantity() : 1);
            ta.setWeightPercent(item.getWeightPercent() != null ? item.getWeightPercent() : BigDecimal.ZERO);
            ta.setNote(item.getNote());
            ta.setIsActive(true);
            assessmentsToSave.add(ta);
            assessmentCount++;
            if (item.getWeightPercent() != null) {
                totalWeight = totalWeight.add(item.getWeightPercent());
            }
        }
        if (!assessmentsToSave.isEmpty()) {
            topicAssessmentRepository.saveAll(assessmentsToSave);
        }
        if (totalWeight.compareTo(BigDecimal.valueOf(100)) > 0) {
            parsed.getWarnings().add("Total assessment weight is " + totalWeight.stripTrailingZeros().toPlainString() + "%, which exceeds 100%.");
        }

        // 4. Save Chapters, Sessions, Activities
        Map<String, DeliveryType> deliveryTypeMap = deliveryTypeRepository.findAll().stream()
                .filter(type -> Boolean.TRUE.equals(type.getIsActive()))
                .collect(Collectors.toMap(
                        dt -> dt.getName().toLowerCase().trim(),
                        Function.identity(),
                        (a, b) -> a
                ));

        Map<String, TrainingFormat> trainingFormatMap = trainingFormatRepository.findAll().stream()
                .filter(type -> Boolean.TRUE.equals(type.getIsActive()))
                .collect(Collectors.toMap(
                        tf -> tf.getName().toLowerCase().trim(),
                        Function.identity(),
                        (a, b) -> a
                ));

        DeliveryType defaultDeliveryType = deliveryTypeMap.values().stream().findFirst().orElse(null);
        TrainingFormat defaultTrainingFormat = trainingFormatMap.values().stream().findFirst().orElse(null);

        int chapterCount = 0;
        int sessionCount = 0;
        int activityCount = 0;

        for (TopicExcelImporter.ParsedChapter pChapter : parsed.getChapters()) {
            TopicChapter chapter = TopicChapter.builder()
                    .topic(savedTopic)
                    .orderNo(pChapter.getOrderNo() != null ? pChapter.getOrderNo() : (chapterCount + 1))
                    .name(pChapter.getName() != null ? pChapter.getName() : ("Chapter " + (chapterCount + 1)))
                    .build();
            TopicChapter savedChapter = topicChapterRepository.save(chapter);
            chapterCount++;

            for (TopicExcelImporter.ParsedSession pSession : pChapter.getSessions()) {
                TopicSession session = TopicSession.builder()
                        .chapter(savedChapter)
                        .sessionNo(pSession.getSessionNo() != null ? pSession.getSessionNo() : (sessionCount + 1))
                        .orderNo(pSession.getOrderNo() != null ? pSession.getOrderNo() : (sessionCount + 1))
                        .content(pSession.getContent())
                        .note(pSession.getNote())
                        .build();
                TopicSession savedSession = topicSessionRepository.save(session);
                sessionCount++;

                List<TopicActivity> activitiesToSave = new ArrayList<>();
                for (TopicExcelImporter.ParsedActivity pActivity : pSession.getActivities()) {
                    DeliveryType dt = null;
                    if (pActivity.getDeliveryTypeName() != null) {
                        dt = deliveryTypeMap.get(pActivity.getDeliveryTypeName().toLowerCase().trim());
                        if (dt == null) {
                            dt = deliveryTypeRepository.findByCode(pActivity.getDeliveryTypeName()).filter(type -> Boolean.TRUE.equals(type.getIsActive())).orElse(null);
                        }
                    }
                    if (dt == null) dt = defaultDeliveryType;

                    TrainingFormat tf = null;
                    if (pActivity.getTrainingFormatName() != null) {
                        tf = trainingFormatMap.get(pActivity.getTrainingFormatName().toLowerCase().trim());
                        if (tf == null) {
                            tf = trainingFormatRepository.findByCode(pActivity.getTrainingFormatName()).filter(type -> Boolean.TRUE.equals(type.getIsActive())).orElse(null);
                        }
                    }
                    if (tf == null) tf = defaultTrainingFormat;

                    TopicActivity activity = TopicActivity.builder()
                            .session(savedSession)
                            .orderNo(pActivity.getOrderNo() != null ? pActivity.getOrderNo() : (activityCount + 1))
                            .content(pActivity.getContent() != null ? pActivity.getContent() : "Activity")
                            .learningObjectives(pActivity.getLearningObjectives())
                            .deliveryType(dt)
                            .trainingFormat(tf)
                            .durationMinutes(pActivity.getDurationMinutes() != null ? pActivity.getDurationMinutes() : 240)
                            .materialsNote(pActivity.getMaterialsNote())
                            .build();
                    activitiesToSave.add(activity);
                    activityCount++;
                }
                if (!activitiesToSave.isEmpty()) {
                    topicActivityRepository.saveAll(activitiesToSave);
                }
            }
        }

        return TopicImportResponse.builder()
                .topicId(savedTopic.getId())
                .code(savedTopic.getCode())
                .name(savedTopic.getName())
                .version(savedTopic.getVersion())
                .status(savedTopic.getStatus().name())
                .chapterCount(chapterCount)
                .sessionCount(sessionCount)
                .activityCount(activityCount)
                .assessmentCount(assessmentCount)
                .warnings(parsed.getWarnings())
                .build();
    }

    private void clearExistingTopicContent(Long topicId) {
        List<TopicActivity> activities = topicActivityRepository.findAllByTopicId(topicId);
        if (!activities.isEmpty()) {
            activities.forEach(item -> item.setIsActive(false));
            topicActivityRepository.saveAll(activities);
        }

        List<TopicSession> sessions = topicSessionRepository.findByChapter_Topic_IdOrderBySessionNoAsc(topicId);
        if (!sessions.isEmpty()) {
            sessions.forEach(item -> item.setIsActive(false));
            topicSessionRepository.saveAll(sessions);
        }

        List<TopicChapter> chapters = topicChapterRepository.findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(topicId);
        if (!chapters.isEmpty()) {
            chapters.forEach(item -> item.setIsActive(false));
            topicChapterRepository.saveAll(chapters);
        }

        List<TopicAssessment> assessments = topicAssessmentRepository.findByTopicIdAndIsActiveTrueAndTopicIsActiveTrueOrderByOrderNoAsc(topicId);
        if (!assessments.isEmpty()) {
            assessments.forEach(item -> item.setIsActive(false));
            topicAssessmentRepository.saveAll(assessments);
        }
        topicAssessmentRepository.flush();
    }

    private void validateScores(TopicRequest req, ValidationContext ctx) {
        if (req.getMaxRetakeCount() != null) {
            if (req.getMaxRetakeCount() < 0 || req.getMaxRetakeCount() > 10) {
                ctx.add("maxRetakeCount", "Max retake count must be between 0 and 10");
            }
        }

        if (req.getPassingScore() != null &&
                (req.getPassingScore().compareTo(BigDecimal.ZERO) < 0 || req.getPassingScore().compareTo(BigDecimal.TEN) > 0)) {
            ctx.add("passingScore", "Passing score must be between 0.0 and 10.0");
        }

        if (req.getRetakeScoreCap() != null &&
                (req.getRetakeScoreCap().compareTo(BigDecimal.ZERO) < 0 || req.getRetakeScoreCap().compareTo(BigDecimal.TEN) > 0)) {
            ctx.add("retakeScoreCap", "Retake score cap must be between 0.0 and 10.0");
        }
    }
}
