package fa.training.courseservice.course_manager.services.training_class;

import fa.training.courseservice.base.crud.CrudAction;
import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.domain.BaseEntity;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.base.dataio.importer.parser.FileParser;
import fa.training.courseservice.base.dataio.importer.parser.ParserFactory;
import fa.training.courseservice.base.dataio.importer.result.ImportResult;
import fa.training.courseservice.base.dataio.importer.result.RowError;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.base.BaseMultiCrudServiceImpl;
import fa.training.courseservice.course_manager.dtos.requests.ClassStaffRequest;
import fa.training.courseservice.course_manager.dtos.requests.TrainingClassRequest;
import fa.training.courseservice.course_manager.dtos.responses.ClassStaffResponse;
import fa.training.courseservice.course_manager.dtos.responses.TraineeTrainingHistoryResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingClassDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.TrainingClassSummaryResponse;
import fa.training.courseservice.course_manager.entites.AcademyBrand;
import fa.training.courseservice.course_manager.entites.ClassStaff;
import fa.training.courseservice.course_manager.entites.ClassTopic;
import fa.training.courseservice.course_manager.entites.DeliveryType;
import fa.training.courseservice.course_manager.entites.Enrollment;
import fa.training.courseservice.course_manager.entites.StaffRole;
import fa.training.courseservice.course_manager.entites.TechnicalGroup;
import fa.training.courseservice.course_manager.entites.TraineeType;
import fa.training.courseservice.course_manager.entites.TrainingClass;
import fa.training.courseservice.course_manager.entites.TrainingFormat;
import fa.training.courseservice.course_manager.entites.TrainingProgram;
import fa.training.courseservice.course_manager.entites.TrainingProgramTopic;
import fa.training.courseservice.course_manager.enums.ClassActivityAction;
import fa.training.courseservice.course_manager.services.security.ClassSecurityService;
import fa.training.courseservice.course_manager.enums.ClassStatus;
import fa.training.courseservice.course_manager.enums.ProgramStatus;
import fa.training.courseservice.course_manager.mapper.TrainingClassMapper;
import fa.training.courseservice.course_manager.enums.EnrollmentStatus;
import fa.training.courseservice.course_manager.repositories.AcademyBrandRepository;
import fa.training.courseservice.course_manager.repositories.ClassStaffRepository;
import fa.training.courseservice.course_manager.repositories.ClassTopicRepository;
import fa.training.courseservice.course_manager.repositories.DeliveryTypeRepository;
import fa.training.courseservice.course_manager.repositories.EnrollmentRepository;
import fa.training.courseservice.course_manager.repositories.StaffRoleRepository;
import fa.training.courseservice.course_manager.repositories.TechnicalGroupRepository;
import fa.training.courseservice.course_manager.repositories.TraineeTypeRepository;
import fa.training.courseservice.course_manager.repositories.TrainingClassRepository;
import fa.training.courseservice.course_manager.repositories.TrainingFormatRepository;
import fa.training.courseservice.course_manager.repositories.TrainingProgramRepository;
import fa.training.courseservice.course_manager.repositories.TrainingProgramTopicRepository;
import fa.training.courseservice.course_manager.services.class_activity.ClassActivityService;
import fa.training.courseservice.course_manager.utils.TrainingClassFilter;
import fa.training.courseservice.exception.BadRequestException;
import fa.training.courseservice.exception.ResourceNotFoundException;
import fa.training.courseservice.usermanagement.integration.UserDirectoryClient;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.experimental.NonFinal;
import jakarta.servlet.http.HttpServletResponse;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import lombok.experimental.FieldDefaults;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import fa.training.courseservice.security.CurrentActor;
import org.springframework.data.jpa.domain.Specification;

import java.io.IOException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
@Transactional
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class TrainingClassServiceImpl
        extends BaseMultiCrudServiceImpl<TrainingClass, Long, TrainingClassRequest, TrainingClassSummaryResponse, TrainingClassDetailResponse, TrainingClassFilter>
        implements TrainingClassService {

    TrainingClassMapper trainingClassMapper;
    TrainingClassRepository trainingClassRepository;
    TrainingProgramRepository trainingProgramRepository;
    AcademyBrandRepository academyBrandRepository;
    TraineeTypeRepository traineeTypeRepository;
    TrainingFormatRepository trainingFormatRepository;
    DeliveryTypeRepository deliveryTypeRepository;
    TechnicalGroupRepository technicalGroupRepository;
    TrainingProgramTopicRepository trainingProgramTopicRepository;
    ClassStaffRepository classStaffRepository;
    StaffRoleRepository staffRoleRepository;
    EnrollmentRepository enrollmentRepository;
    ClassActivityService classActivityService;
    ClassTopicRepository classTopicRepository;

    @PersistenceContext
    @NonFinal
    EntityManager entityManager;
    @NonFinal
    @Autowired(required = false)
    fa.training.courseservice.course_manager.events.CourseDomainEventPublisher eventPublisher;
    UserDirectoryClient userDirectoryClient;
    ParserFactory parserFactory;

    @Autowired
    public TrainingClassServiceImpl(
            TrainingClassMapper trainingClassMapper,
            TrainingClassRepository trainingClassRepository,
            TrainingProgramRepository trainingProgramRepository,
            AcademyBrandRepository academyBrandRepository,
            TraineeTypeRepository traineeTypeRepository,
            TrainingFormatRepository trainingFormatRepository,
            DeliveryTypeRepository deliveryTypeRepository,
            TechnicalGroupRepository technicalGroupRepository,
            TrainingProgramTopicRepository trainingProgramTopicRepository,
            ClassStaffRepository classStaffRepository,
            StaffRoleRepository staffRoleRepository,
            EnrollmentRepository enrollmentRepository,
            ClassActivityService classActivityService,
            ClassTopicRepository classTopicRepository,
            UserDirectoryClient userDirectoryClient,
            ParserFactory parserFactory
    ) {
        this.trainingClassMapper = trainingClassMapper;
        this.trainingClassRepository = trainingClassRepository;
        this.trainingProgramRepository = trainingProgramRepository;
        this.academyBrandRepository = academyBrandRepository;
        this.traineeTypeRepository = traineeTypeRepository;
        this.trainingFormatRepository = trainingFormatRepository;
        this.deliveryTypeRepository = deliveryTypeRepository;
        this.technicalGroupRepository = technicalGroupRepository;
        this.trainingProgramTopicRepository = trainingProgramTopicRepository;
        this.classStaffRepository = classStaffRepository;
        this.staffRoleRepository = staffRoleRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.classActivityService = classActivityService;
        this.classTopicRepository = classTopicRepository;
        this.userDirectoryClient = userDirectoryClient;
        this.parserFactory = parserFactory;
    }

    public TrainingClassServiceImpl(
            TrainingClassMapper trainingClassMapper,
            TrainingClassRepository trainingClassRepository,
            TrainingProgramRepository trainingProgramRepository,
            AcademyBrandRepository academyBrandRepository,
            TraineeTypeRepository traineeTypeRepository,
            TrainingFormatRepository trainingFormatRepository,
            DeliveryTypeRepository deliveryTypeRepository,
            TechnicalGroupRepository technicalGroupRepository,
            TrainingProgramTopicRepository trainingProgramTopicRepository,
            ClassStaffRepository classStaffRepository,
            StaffRoleRepository staffRoleRepository,
            EnrollmentRepository enrollmentRepository,
            ClassActivityService classActivityService,
            ClassTopicRepository classTopicRepository
    ) {
        this(
                trainingClassMapper,
                trainingClassRepository,
                trainingProgramRepository,
                academyBrandRepository,
                traineeTypeRepository,
                trainingFormatRepository,
                deliveryTypeRepository,
                technicalGroupRepository,
                trainingProgramTopicRepository,
                classStaffRepository,
                staffRoleRepository,
                enrollmentRepository,
                classActivityService,
                classTopicRepository,
                null,
                null
        );
    }

    @Override
    public Page<TrainingClassSummaryResponse> getAll(Pageable pageable, String search, TrainingClassFilter filter) {
        checkPermission(CrudAction.READ);

        Specification<TrainingClass> spec = (root, query, cb) -> cb.isTrue(root.get("isActive"));
        Specification<TrainingClass> filterSpec = autoSpecBuilder.build(filter);
        Specification<TrainingClass> searchSpec = buildSearchSpec(search);

        if (filterSpec != null) spec = spec.and(filterSpec);
        if (searchSpec != null) spec = spec.and(searchSpec);

        CurrentActor principal = CurrentActor.current().orElse(null);
        boolean isAdmin = ClassSecurityService.isAdmin(principal);

        if (!isAdmin) {
            Long userId = principal != null && principal.userId() != null ? principal.userId() : -1L;
            List<Long> assignedIds = classStaffRepository.findClassIdsByUserId(userId);
            if (assignedIds.isEmpty()) return Page.empty(pageable);
            spec = spec.and((root, query, cb) -> root.get("id").in(assignedIds));
        }

        Page<TrainingClassSummaryResponse> page = trainingClassRepository.findAll(spec, pageable)
                .map(trainingClassMapper::toSummaryResponse);
        if (page.isEmpty()) return page;
        List<Long> ids = page.getContent().stream().map(TrainingClassSummaryResponse::getId).toList();
        Map<Long, Long> counts = enrollmentRepository.countTraineesByClassIds(ids).stream()
                .collect(Collectors.toMap(EnrollmentRepository.ClassTraineeCount::getClassId,
                        EnrollmentRepository.ClassTraineeCount::getTraineeCount));
        Map<Long, List<ClassStaffResponse>> staffsByClass = classStaffRepository
                .findActiveStaffForClasses(ids, List.of(StaffRole.CLASS_ADMIN, StaffRole.MASTER_TRAINER)).stream()
                .map(trainingClassMapper::toClassStaffResponse)
                .collect(Collectors.groupingBy(ClassStaffResponse::getTrainingClassId));
        page.forEach(item -> {
            item.setActualTraineeCount(counts.getOrDefault(item.getId(), 0L));
            List<ClassStaffResponse> staffs = staffsByClass.getOrDefault(item.getId(), List.of());
            item.setClassAdmins(staffNames(staffs, StaffRole.CLASS_ADMIN));
            item.setMasterTrainers(staffNames(staffs, StaffRole.MASTER_TRAINER));
        });
        return page;
    }

    private List<String> staffNames(List<ClassStaffResponse> staffs, String roleCode) {
        return staffs.stream().filter(staff -> roleCode.equals(staff.getRoleCode()))
                .map(staff -> {
                    if (staff.getUserFullName() != null && !staff.getUserFullName().isBlank()) {
                        return staff.getUserFullName().trim();
                    }
                    if (staff.getUserCode() != null && !staff.getUserCode().isBlank()) {
                        return staff.getUserCode();
                    }
                    if (staff.getUserEmail() != null && !staff.getUserEmail().isBlank()) {
                        return staff.getUserEmail();
                    }
                    return "User " + staff.getUserId();
                }).toList();
    }

    @Override
    public TrainingClassDetailResponse getById(Long id) {
        return withMyClassRoles(super.getById(id));
    }

    private TrainingClassDetailResponse withMyClassRoles(TrainingClassDetailResponse response) {
        CurrentActor.current().ifPresent(principal -> {
            if (!ClassSecurityService.isAdmin(principal) && principal.userId() != null) {
                List<String> roles = classStaffRepository.findRoleCodesByTrainingClassIdAndUserId(response.getId(), principal.userId());
                response.setMyClassRoles(roles);
            }
        });
        return response;
    }

    @Override
    protected BaseCrudRepository<TrainingClass, Long> getRepository() {
        return trainingClassRepository;
    }

    @Override
    protected BaseMultiCrudMapper<TrainingClass, TrainingClassRequest, TrainingClassSummaryResponse, TrainingClassDetailResponse> getMapper() {
        return trainingClassMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"code", "name"};
    }

    @Override
    protected void afterCreate(TrainingClass entity, TrainingClassRequest request) {
        classActivityService.recordHistory(entity, ClassActivityAction.CLASS_CREATED, "has created the class.", null);

        assignRequestedStaffs(entity, request);
        CurrentActor principal = CurrentActor.current().orElse(null);
        if (principal != null && principal.userId() != null && !ClassSecurityService.isAdmin(principal)) {
            Long creatorId = principal.userId();
            boolean hasAdmin = entity.getClassStaffs().stream().anyMatch(cs ->
                    Boolean.TRUE.equals(cs.getIsActive()) && creatorId.equals(cs.getUserId())
                            && StaffRole.CLASS_ADMIN.equals(cs.getRole().getCode()));
            if (!hasAdmin) {
                StaffRole role = staffRoleRepository.findByCode(StaffRole.CLASS_ADMIN)
                        .filter(r -> Boolean.TRUE.equals(r.getIsActive()))
                        .orElseThrow(() -> new ResourceNotFoundException("Active Class Admin role not found"));
                ClassStaff staff = classStaffRepository.save(ClassStaff.builder()
                        .trainingClass(entity)
                        .userId(creatorId)
                        .userFullName(principal.displayName())
                        .userEmail(principal.email())
                        .role(role)
                        .build());
                entity.getClassStaffs().add(staff);
                classActivityService.recordHistory(entity, ClassActivityAction.STAFF_ASSIGNED,
                        "has assigned creator #" + creatorId + " as Class Admin.", null);
            }
        }
    }

    @Override
    public TrainingClassDetailResponse create(TrainingClassRequest request) {
        return withMyClassRoles(super.create(request));
    }

    @Override
    protected void afterUpdate(TrainingClass entity, TrainingClassRequest request) {
        assignRequestedStaffs(entity, request);
    }

    private void assignRequestedStaffs(TrainingClass entity, TrainingClassRequest request) {
        if (request.getClassStaffs() != null) {
            for (ClassStaffRequest staff : request.getClassStaffs()) assignStaff(entity, staff);
        }
    }

    @Override
    public TrainingClassDetailResponse update(Long id, TrainingClassRequest request) {
        checkPermission(CrudAction.UPDATE);
        TrainingClass entity = trainingClassRepository.findById(id).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Training class not found"));
        Map<String, Object> before = classState(entity);
        TrainingClassDetailResponse response = super.update(id, request);
        Map<String, Object> after = classState(entity);
        String changes = before.keySet().stream().filter(key -> !Objects.equals(before.get(key), after.get(key)))
                .map(key -> key + ": " + before.get(key) + " -> " + after.get(key))
                .collect(Collectors.joining("; "));
        if (!changes.isEmpty()) {
            classActivityService.recordHistory(entity, ClassActivityAction.CLASS_UPDATED,
                    "has updated class information: " + changes, null);
        }
        return withMyClassRoles(response);
    }

    private Map<String, Object> classState(TrainingClass entity) {
        Map<String, Object> state = new LinkedHashMap<>();
        state.put("code", entity.getCode());
        state.put("name", entity.getName());
        state.put("programId", referenceId(entity.getProgram()));
        state.put("academyBrandId", referenceId(entity.getAcademyBrand()));
        state.put("departmentId", entity.getDepartmentId());
        state.put("location", entity.getLocation());
        state.put("traineeTypeId", referenceId(entity.getTraineeType()));
        state.put("trainingFormatId", referenceId(entity.getTrainingFormat()));
        state.put("deliveryTypeId", referenceId(entity.getDeliveryType()));
        state.put("skillId", referenceId(entity.getSkill()));
        state.put("status", entity.getStatus());
        state.put("plannedTraineeCount", entity.getPlannedTraineeCount());
        state.put("plannedRevenue", entity.getPlannedRevenue());
        state.put("globalSe", entity.getGlobalSe());
        state.put("jobRecommendation", entity.getJobRecommendation());
        state.put("salaryPaid", entity.getSalaryPaid());
        state.put("keyProgram", entity.getKeyProgram());
        state.put("scope", entity.getScope());
        state.put("subjectType", entity.getSubjectType());
        state.put("expectedStartDate", entity.getExpectedStartDate());
        state.put("expectedEndDate", entity.getExpectedEndDate());
        state.put("actualStartDate", entity.getActualStartDate());
        state.put("actualEndDate", entity.getActualEndDate());
        state.put("earlyGraduatedDate", entity.getEarlyGraduatedDate());
        state.put("note", entity.getNote());
        state.put("isActive", entity.getIsActive());
        return state;
    }

    private Long referenceId(BaseEntity entity) {
        return entity == null ? null : entity.getId();
    }

    @Override
    public TrainingClassDetailResponse changeStatus(Long id, ClassStatus status) {
        checkPermission(CrudAction.UPDATE);
        TrainingClass entity = trainingClassRepository.findById(id).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Training class not found with id: " + id));
        ValidationContext ctx = new ValidationContext();
        if (status == null) {
            ctx.add("status", "Class status is required");
        }
        ctx.throwIfErrors();

        ClassStatus current = entity.getStatus();
        if (current == status) {
            return withMyClassRoles(trainingClassMapper.toDetailResponse(entity));
        }
        boolean allowed = current == ClassStatus.DRAFT
                && (status == ClassStatus.ONGOING || status == ClassStatus.CANCELLED)
                || current == ClassStatus.ONGOING
                && (status == ClassStatus.COMPLETED || status == ClassStatus.CANCELLED);
        if (!allowed) {
            ctx.add("status", "Cannot change class status from " + current + " to " + status);
        }
        ctx.throwIfErrors();

        entity.setStatus(status);
        TrainingClass saved = trainingClassRepository.save(entity);
        classActivityService.recordHistory(saved, ClassActivityAction.CLASS_STATUS_CHANGED,
                "has changed class status from " + current + " to " + status + ".", null);
        if (eventPublisher != null) {
            eventPublisher.publishClassStatusChanged(saved.getId(), saved.getCode(), current.name(), status.name());
        }
        return withMyClassRoles(trainingClassMapper.toDetailResponse(saved));
    }

    @Override
    public void assertEditable(TrainingClass trainingClass) {
        ValidationContext ctx = new ValidationContext();
        if (trainingClass.getStatus() != ClassStatus.DRAFT
                && trainingClass.getStatus() != ClassStatus.ONGOING) {
            ctx.add("status", "Only DRAFT or ONGOING classes can be edited");
        }
        ctx.throwIfErrors();
    }

    @Override
    protected void beforeCreate(TrainingClass entity, TrainingClassRequest request, ValidationContext ctx) {
        if (trainingClassRepository.existsByCode(request.getCode())) {
            ctx.add("code", "Training class code already exists");
        }
        if (request.getStatus() != null && request.getStatus() != ClassStatus.DRAFT) {
            ctx.add("status", "A training class must be created as DRAFT");
        }

        TrainingProgram program = null;
        if (request.getProgramId() == null) {
            ctx.add("programId", "Program is required");
        } else {
            program = trainingProgramRepository.findById(request.getProgramId()).filter(e -> Boolean.TRUE.equals(e.getIsActive())).orElse(null);
            if (program == null) {
                ctx.add("programId", "Program not found with id: " + request.getProgramId());
            } else if (program.getStatus() != ProgramStatus.ACTIVE) {
                ctx.add("programId", "Program must be ACTIVE");
            }
        }
        AcademyBrand academyBrand = resolveReference(request.getAcademyBrandId(), null,
                academyBrandRepository, "academyBrandId", true, ctx);
        TraineeType traineeType = resolveReference(request.getTraineeTypeId(), null,
                traineeTypeRepository, "traineeTypeId", true, ctx);
        UserDirectoryClient.DepartmentSummary department = null;
        if (request.getDepartmentId() != null) {
            department = userDirectoryClient != null
                    ? userDirectoryClient.findDepartmentById(request.getDepartmentId()).orElse(null)
                    : null;
            if (department == null) {
                ctx.add("departmentId", "Department not found with id: " + request.getDepartmentId());
            }
        }
        TrainingFormat trainingFormat = resolveReference(request.getTrainingFormatId(), null,
                trainingFormatRepository, "trainingFormatId", false, ctx);
        DeliveryType deliveryType = resolveReference(request.getDeliveryTypeId(), null,
                deliveryTypeRepository, "deliveryTypeId", false, ctx);
        TechnicalGroup skill = resolveReference(request.getSkillId(), null,
                technicalGroupRepository, "skillId", false, ctx);

        validateDatesAndCount(request.getExpectedStartDate(), request.getExpectedEndDate(),
                request.getActualStartDate(), request.getActualEndDate(), request.getPlannedTraineeCount(), ctx);
        validateSelectedDate(request.getExpectedStartDate(), null, "expectedStartDate", ctx);
        validateSelectedDate(request.getExpectedEndDate(), null, "expectedEndDate", ctx);
        if (ctx.hasErrors()) {
            return;
        }
        entity.setStatus(ClassStatus.DRAFT);
        entity.setProgram(program);
        entity.setAcademyBrand(academyBrand);
        entity.setTraineeType(traineeType);
        entity.setDepartmentId(department != null ? department.id() : null);
        entity.setDepartmentName(department != null ? department.name() : null);
        entity.setTrainingFormat(trainingFormat);
        entity.setDeliveryType(deliveryType);
        entity.setSkill(skill);

        generateClassTopicsFromProgram(entity, program);
    }

    private void generateClassTopicsFromProgram(TrainingClass entity, TrainingProgram program) {
        if (program == null) return;
        List<TrainingProgramTopic> programTopics = trainingProgramTopicRepository
                .findByTrainingProgramIdAndIsActiveTrueOrderByDisplayOrderAsc(program.getId());
        List<ClassTopic> existing = entity.getId() == null ? new ArrayList<>(entity.getClassTopics())
                : classTopicRepository.findByTrainingClassId(entity.getId());
        entity.getClassTopics().forEach(link -> link.setIsActive(false));
        entity.getClassTopics().clear();
        int seq = 1;
        for (TrainingProgramTopic pt : programTopics) {
            if (!Boolean.TRUE.equals(pt.getIsActive())) continue;
            ClassTopic classTopic = existing.stream()
                    .filter(link -> !link.isAdditional() && link.getProgramTopic() != null
                            && Objects.equals(link.getProgramTopic().getId(), pt.getId()))
                    .findFirst().orElseGet(ClassTopic::new);
            classTopic.setTrainingClass(entity);
            classTopic.setTopic(pt.getTopic());
            classTopic.setProgramTopic(pt);
            classTopic.setSequenceNo(seq++);
            classTopic.setAdditional(false);
            classTopic.setIsActive(true);
            entity.getClassTopics().add(classTopic);
        }
    }

    @Override
    protected void beforeUpdate(TrainingClass entity, TrainingClassRequest request, ValidationContext ctx) {
        assertEditable(entity);
        if (request.getStatus() != null && request.getStatus() != entity.getStatus()) {
            ctx.add("status", "Use the status endpoint to change class status");
        }
        Long programId = entity.getProgram() != null ? entity.getProgram().getId() : null;
        boolean programChanged = request.getProgramId() != null && !request.getProgramId().equals(programId);
        TrainingProgram program = entity.getProgram();
        if (programChanged) {
            program = trainingProgramRepository.findById(request.getProgramId()).filter(e -> Boolean.TRUE.equals(e.getIsActive())).orElse(null);
            if (program == null) {
                ctx.add("programId", "Program not found with id: " + request.getProgramId());
            } else if (program.getStatus() != ProgramStatus.ACTIVE) {
                ctx.add("programId", "Program must be ACTIVE");
            }
        }
        String code = request.getCode() != null ? request.getCode() : entity.getCode();
        if (trainingClassRepository.existsByCodeAndIdNot(code, entity.getId())) {
            ctx.add("code", "Training class code already exists");
        }

        AcademyBrand academyBrand = resolveReference(request.getAcademyBrandId(), entity.getAcademyBrand(),
                academyBrandRepository, "academyBrandId", false, ctx);
        TraineeType traineeType = resolveReference(request.getTraineeTypeId(), entity.getTraineeType(),
                traineeTypeRepository, "traineeTypeId", false, ctx);
        Long resolvedDeptId = entity.getDepartmentId();
        String resolvedDeptName = entity.getDepartmentName();
        if (request.hasDepartmentId()) {
            if (request.getDepartmentId() == null) {
                resolvedDeptId = null;
                resolvedDeptName = null;
            } else {
                UserDirectoryClient.DepartmentSummary dept = userDirectoryClient != null
                        ? userDirectoryClient.findDepartmentById(request.getDepartmentId()).orElse(null)
                        : null;
                if (dept == null) {
                    ctx.add("departmentId", "Department not found with id: " + request.getDepartmentId());
                } else {
                    resolvedDeptId = dept.id();
                    resolvedDeptName = dept.name();
                }
            }
        }
        TrainingFormat trainingFormat = resolveReference(request.getTrainingFormatId(), entity.getTrainingFormat(),
                trainingFormatRepository, "trainingFormatId", false, ctx);
        DeliveryType deliveryType = resolveReference(request.getDeliveryTypeId(), entity.getDeliveryType(),
                deliveryTypeRepository, "deliveryTypeId", false, ctx);
        TechnicalGroup skill = resolveReference(request.getSkillId(), entity.getSkill(),
                technicalGroupRepository, "skillId", false, ctx);

        validateDatesAndCount(
                request.getExpectedStartDate() != null ? request.getExpectedStartDate() : entity.getExpectedStartDate(),
                request.getExpectedEndDate() != null ? request.getExpectedEndDate() : entity.getExpectedEndDate(),
                request.getActualStartDate() != null ? request.getActualStartDate() : entity.getActualStartDate(),
                request.getActualEndDate() != null ? request.getActualEndDate() : entity.getActualEndDate(),
                request.getPlannedTraineeCount() != null ? request.getPlannedTraineeCount() : entity.getPlannedTraineeCount(), ctx);
        validateSelectedDate(request.getExpectedStartDate(), entity.getExpectedStartDate(), "expectedStartDate", ctx);
        validateSelectedDate(request.getExpectedEndDate(), entity.getExpectedEndDate(), "expectedEndDate", ctx);
        if (ctx.hasErrors()) {
            return;
        }
        entity.setAcademyBrand(academyBrand);
        entity.setTraineeType(traineeType);
        entity.setDepartmentId(resolvedDeptId);
        entity.setDepartmentName(resolvedDeptName);
        entity.setTrainingFormat(trainingFormat);
        entity.setDeliveryType(deliveryType);
        entity.setSkill(skill);
        if (programChanged) {
            entity.setProgram(program);
            generateClassTopicsFromProgram(entity, program);
        }
    }

    @Override
    protected void beforeDelete(TrainingClass entity) {
        ValidationContext ctx = new ValidationContext();
        if (entity.getStatus() != ClassStatus.DRAFT) {
            ctx.add("status", "Only DRAFT classes can be deleted");
        }
        ctx.throwIfErrors();
        entity.getClassStaffs().forEach(link -> link.setIsActive(false));
        entity.getClassTopics().forEach(link -> link.setIsActive(false));
        classActivityService.cleanupByClass(entity.getId());
        entityManager.flush();
        entityManager.createQuery("update Attendance e set e.isActive = false where e.enrollment.trainingClass.id = :id and e.isActive = true")
                .setParameter("id", entity.getId()).executeUpdate();
        entityManager.createQuery("update EnrollmentMilestone e set e.isActive = false where e.enrollment.trainingClass.id = :id and e.isActive = true")
                .setParameter("id", entity.getId()).executeUpdate();
        entityManager.createQuery("update Enrollment e set e.isActive = false where e.trainingClass.id = :id and e.isActive = true")
                .setParameter("id", entity.getId()).executeUpdate();
        entityManager.createQuery("update ClassMilestoneTopic e set e.isActive = false where e.classMilestone.trainingClass.id = :id and e.isActive = true")
                .setParameter("id", entity.getId()).executeUpdate();
        entityManager.createQuery("update ClassMilestone e set e.isActive = false where e.trainingClass.id = :id and e.isActive = true")
                .setParameter("id", entity.getId()).executeUpdate();
        entityManager.createQuery("update ScheduledActivity e set e.isActive = false where e.calendarDay.calendarBlock.calendarVersion.trainingClass.id = :id and e.isActive = true")
                .setParameter("id", entity.getId()).executeUpdate();
        entityManager.createQuery("update CalendarDay e set e.isActive = false where e.calendarBlock.calendarVersion.trainingClass.id = :id and e.isActive = true")
                .setParameter("id", entity.getId()).executeUpdate();
        entityManager.createQuery("update CalendarBlock e set e.isActive = false where e.calendarVersion.trainingClass.id = :id and e.isActive = true")
                .setParameter("id", entity.getId()).executeUpdate();
        entityManager.createQuery("update CalendarVersion e set e.isActive = false, e.versionLock = coalesce(e.versionLock, 0) + 1 where e.trainingClass.id = :id and e.isActive = true")
                .setParameter("id", entity.getId()).executeUpdate();
        entityManager.createQuery("update CalendarActivationHistory e set e.isActive = false where e.trainingClassId = :id and e.isActive = true")
                .setParameter("id", entity.getId()).executeUpdate();
    }

    private <E extends BaseEntity> E resolveReference(Long id, E current, BaseCrudRepository<E, Long> repository,
                                                      String field, boolean required, ValidationContext ctx) {
        if (id == null) {
            if (required) {
                ctx.add(field, "Reference is required");
            }
            return current;
        }
        if (current != null && id.equals(current.getId())) {
            return current;
        }
        E selected = repository.findById(id).orElse(null);
        if (selected == null) {
            ctx.add(field, "Reference not found with id: " + id);
        } else if (!Boolean.TRUE.equals(selected.getIsActive())) {
            ctx.add(field, "Selected reference is inactive");
        }
        return selected;
    }

    private void validateSelectedDate(LocalDate selected, LocalDate current, String field, ValidationContext ctx) {
        if (selected != null && !selected.equals(current)
                && selected.isBefore(LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")))) {
            ctx.add(field, "Date must not be in the past");
        }
    }

    private void validateDatesAndCount(LocalDate expectedStart, LocalDate expectedEnd,
                                       LocalDate actualStart, LocalDate actualEnd, Integer count,
                                       ValidationContext ctx) {
        if (expectedStart == null) {
            ctx.add("expectedStartDate", "Expected start date is required");
        }
        if (expectedEnd == null) {
            ctx.add("expectedEndDate", "Expected end date is required");
        }
        if (expectedStart != null && expectedEnd != null && expectedEnd.isBefore(expectedStart)) {
            ctx.add("expectedEndDate", "Expected end date must not be before expected start date");
        }
        if (actualStart != null && actualEnd != null && actualEnd.isBefore(actualStart)) {
            ctx.add("actualEndDate", "Actual end date must not be before actual start date");
        }
        if (count != null && count < 0) {
            ctx.add("plannedTraineeCount", "Planned trainee count must not be negative");
        }
    }

    @Override
    @Transactional(readOnly = true)
    public List<ClassStaffResponse> getClassStaffs(Long trainingClassId) {
        checkPermission(CrudAction.READ);
        if (!trainingClassRepository.findById(trainingClassId).filter(e -> Boolean.TRUE.equals(e.getIsActive())).isPresent()) {
            throw new ResourceNotFoundException("Training class not found with id: " + trainingClassId);
        }
        if (classStaffRepository == null) {
            return List.of();
        }
        List<ClassStaff> staffs = classStaffRepository.findByTrainingClassIdAndIsActiveTrue(trainingClassId);
        return staffs.stream().map(trainingClassMapper::toClassStaffResponse).toList();
    }

    @Override
    public void validateStaffRole(Long userId, Long roleId) {
        StaffRole staffRole = staffRoleRepository.findById(roleId)
                .orElseThrow(() -> new ResourceNotFoundException("Staff role not found with id: " + roleId));
        UserDirectoryClient.UserSummary user = (userDirectoryClient != null ? userDirectoryClient.findUserById(userId) : Optional.<UserDirectoryClient.UserSummary>empty())
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        boolean match = user.roleCodes() != null && user.roleCodes().stream()
                .anyMatch(roleName -> roleName != null && (
                        roleName.equalsIgnoreCase(staffRole.getCode())
                                || "ADMIN".equalsIgnoreCase(roleName)));

        if (!match) {
            throw new BadRequestException("Target user " + user.email() + " does not have the system role " + staffRole.getCode() + " required for this staff assignment.");
        }
    }

    public ClassStaffResponse assignStaff(Long trainingClassId, ClassStaffRequest request) {
        checkPermission(CrudAction.UPDATE);
        TrainingClass trainingClass = trainingClassRepository.findById(trainingClassId).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Training class not found with id: " + trainingClassId));
        assertEditable(trainingClass);
        return assignStaff(trainingClass, request);
    }

    private ClassStaffResponse assignStaff(TrainingClass trainingClass, ClassStaffRequest request) {
        Long trainingClassId = trainingClass.getId();
        ValidationContext ctx = new ValidationContext();
        if (request.getUserId() == null) {
            ctx.add("userId", "User ID is required");
        }
        if (request.getRoleId() == null) {
            ctx.add("roleId", "Staff role ID is required");
        }
        ctx.throwIfErrors();

        UserDirectoryClient.UserSummary user = userDirectoryClient != null
                ? userDirectoryClient.findUserById(request.getUserId()).orElse(null)
                : null;
        if (user == null) {
            ctx.add("userId", "User not found with id: " + request.getUserId());
        } else if (!Boolean.TRUE.equals(user.isActive())) {
            ctx.add("userId", "Selected user is inactive");
        }

        StaffRole role = staffRoleRepository != null
                ? staffRoleRepository.findById(request.getRoleId()).filter(e -> Boolean.TRUE.equals(e.getIsActive())).orElse(null)
                : null;
        if (role == null) {
            ctx.add("roleId", "Staff role not found with id: " + request.getRoleId());
        } else if (!Boolean.TRUE.equals(role.getIsActive())) {
            ctx.add("roleId", "Selected staff role is inactive");
        }

        if (classStaffRepository != null
                && classStaffRepository.existsByTrainingClassIdAndUserIdAndRoleIdAndIsActiveTrue(trainingClassId, request.getUserId(), request.getRoleId())) {
            String roleName = role != null ? role.getName() : "this role";
            ctx.add("userId", "This user is already assigned to the class as " + roleName);
        }
        ctx.throwIfErrors();
        validateStaffRole(request.getUserId(), request.getRoleId());

        ClassStaff classStaff = classStaffRepository
                .findByTrainingClassIdAndUserIdAndRoleId(trainingClassId, user.id(), role.getId())
                .orElseGet(() -> ClassStaff.builder()
                        .trainingClass(trainingClass)
                        .userId(user.id())
                        .userCode(user.userCode())
                        .userFullName(user.fullName())
                        .userEmail(user.email())
                        .role(role)
                        .build());
        classStaff.setUserCode(user.userCode());
        classStaff.setUserFullName(user.fullName());
        classStaff.setUserEmail(user.email());
        classStaff.setIsActive(true);
        ClassStaff saved = classStaffRepository.save(classStaff);
        if (!trainingClass.getClassStaffs().contains(saved)) trainingClass.getClassStaffs().add(saved);
        classActivityService.recordHistory(trainingClass, ClassActivityAction.STAFF_ASSIGNED,
                "has assigned " + (user.userCode() == null ? user.fullName() : user.userCode())
                        + " as " + role.getName() + ".", null);
        return trainingClassMapper.toClassStaffResponse(saved);
    }

    @Override
    public void removeStaff(Long trainingClassId, Long staffId) {
        checkPermission(CrudAction.UPDATE);
        TrainingClass trainingClass = trainingClassRepository.findById(trainingClassId).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Training class not found with id: " + trainingClassId));
        assertEditable(trainingClass);

        if (classStaffRepository == null) {
            return;
        }
        ClassStaff staff = classStaffRepository.findById(staffId).filter(link -> Boolean.TRUE.equals(link.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Staff assignment not found with id: " + staffId));

        if (!staff.getTrainingClass().getId().equals(trainingClassId)) {
            ValidationContext ctx = new ValidationContext();
            ctx.add("staffId", "Staff assignment does not belong to this training class");
            ctx.throwIfErrors();
        }

        String staffLabel = staff.getUserCode() != null ? staff.getUserCode()
                : (staff.getUserFullName() != null ? staff.getUserFullName() : String.valueOf(staff.getUserId()));
        String description = "has removed "
                + staffLabel
                + " from staff role " + staff.getRole().getName() + ".";
        staff.setIsActive(false);
        classStaffRepository.save(staff);
        trainingClass.getClassStaffs().removeIf(link -> Objects.equals(link.getId(), staffId));
        classActivityService.recordHistory(trainingClass, ClassActivityAction.STAFF_REMOVED, description, null);
    }

    @Override
    public List<TraineeTrainingHistoryResponse> getClassesByTrainee(Long traineeId) {
        return enrollmentRepository.findByTraineeIdAndIsActiveTrueAndTrainingClassIsActiveTrueOrderByEnrolledDateDesc(traineeId).stream()
                .map(e -> TraineeTrainingHistoryResponse.builder()
                        .enrollmentId(e.getId())
                        .trainingClassId(e.getTrainingClass() != null ? e.getTrainingClass().getId() : null)
                        .trainingClassCode(e.getTrainingClass() != null ? e.getTrainingClass().getCode() : null)
                        .trainingClassName(e.getTrainingClass() != null ? e.getTrainingClass().getName() : null)
                        .status(e.getStatus())
                        .enrolledDate(e.getEnrolledDate())
                        .endedDate(e.getEndedDate())
                        .statusReason(e.getStatusReason())
                        .build())
                .toList();
    }

    @Override
    public void exportClassTrainees(Long classId, HttpServletResponse response) throws IOException {
        TrainingClass trainingClass = trainingClassRepository.findById(classId)
                .orElseThrow(() -> new ResourceNotFoundException("Training class not found with id: " + classId));

        List<Enrollment> enrollments = enrollmentRepository.findWithTraineeByClassId(classId);

        try (Workbook workbook = new XSSFWorkbook()) {
            Sheet sheet = workbook.createSheet("Trainee Roster");
            Row headerRow = sheet.createRow(0);
            String[] headers = {
                    "No", "Trainee Code", "Full Name", "Email", "Phone",
                    "Department", "Level", "Skills", "Status", "Enrolled Date"
            };
            for (int i = 0; i < headers.length; i++) {
                headerRow.createCell(i).setCellValue(headers[i]);
            }

            List<Long> traineeIds = enrollments.stream().map(Enrollment::getTraineeId).filter(Objects::nonNull).distinct().toList();
            Map<Long, UserDirectoryClient.TraineeSummary> traineesById = userDirectoryClient != null
                    ? userDirectoryClient.findTraineesByIds(traineeIds)
                    : Map.of();

            int rowIndex = 1;
            for (Enrollment e : enrollments) {
                Row row = sheet.createRow(rowIndex++);
                UserDirectoryClient.TraineeSummary t = traineesById.get(e.getTraineeId());
                String fullName = t != null && t.fullName() != null && !t.fullName().isBlank()
                        ? t.fullName()
                        : (e.getTraineeName() != null ? e.getTraineeName() : "");
                String userCode = t != null && t.userCode() != null ? t.userCode()
                        : (e.getTraineeCode() != null ? e.getTraineeCode() : "");
                String email = t != null && t.email() != null ? t.email()
                        : (e.getTraineeEmail() != null ? e.getTraineeEmail() : "");
                String phone = t != null && t.phone() != null ? t.phone() : "";

                row.createCell(0).setCellValue(rowIndex - 1);
                row.createCell(1).setCellValue(userCode);
                row.createCell(2).setCellValue(fullName);
                row.createCell(3).setCellValue(email);
                row.createCell(4).setCellValue(phone);
                row.createCell(5).setCellValue("");
                row.createCell(6).setCellValue("");
                row.createCell(7).setCellValue("");
                row.createCell(8).setCellValue(e.getStatus() != null ? e.getStatus().name() : "");
                row.createCell(9).setCellValue(e.getEnrolledDate() != null ? e.getEnrolledDate().toString() : "");
            }

            for (int i = 0; i < headers.length; i++) {
                sheet.autoSizeColumn(i);
            }

            String fileCode = trainingClass.getCode() != null ? trainingClass.getCode() : String.valueOf(classId);
            String fileName = "roster_" + fileCode + ".xlsx";
            response.setContentType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
            response.setHeader("Content-Disposition", "attachment; filename=\"" + fileName + "\"");
            response.setHeader("Access-Control-Expose-Headers", "Content-Disposition");

            workbook.write(response.getOutputStream());
        }
    }

    @Override
    public ImportResult importClassTrainees(Long classId, MultipartFile file) {
        TrainingClass trainingClass = trainingClassRepository.findById(classId)
                .orElseThrow(() -> new ResourceNotFoundException("Training class not found with id: " + classId));

        if (trainingClass.getStatus() == ClassStatus.CANCELLED || trainingClass.getStatus() == ClassStatus.COMPLETED) {
            throw new BadRequestException("Cannot import trainees into a " + trainingClass.getStatus() + " class");
        }

        ImportResult result = new ImportResult();
        int successCount = 0;
        int failureCount = 0;
        List<RowError> errors = new ArrayList<>();

        List<Map<String, String>> rows;
        try {
            FileParser parser = parserFactory.getParser(file.getOriginalFilename());
            rows = parser.parse(file.getInputStream());
        } catch (Exception e) {
            throw new BadRequestException("Failed to parse file: " + e.getMessage());
        }

        int rowNumber = 1;
        for (Map<String, String> row : rows) {
            rowNumber++;
            String email = getField(row, "Email", "email");
            String userCode = getField(row, "User Code", "userCode", "Trainee Code", "traineeCode");

            if (email == null || email.isBlank()) {
                errors.add(new RowError(rowNumber, "Email is required"));
                failureCount++;
                continue;
            }
            email = email.trim();

            // 1. Lookup trainee
            Optional<UserDirectoryClient.TraineeSummary> traineeOpt = userDirectoryClient != null
                    ? userDirectoryClient.findTraineeByEmail(email)
                    : Optional.empty();
            if (traineeOpt.isEmpty() && userCode != null && !userCode.isBlank() && userDirectoryClient != null) {
                traineeOpt = userDirectoryClient.findTraineeByCode(userCode.trim());
            }

            if (traineeOpt.isEmpty()) {
                errors.add(new RowError(rowNumber, "Trainee with email '" + email + "' does not exist in the system"));
                failureCount++;
                continue;
            }

            UserDirectoryClient.TraineeSummary trainee = traineeOpt.get();

            // 2. Duplicate check in this class
            if (enrollmentRepository.existsByTrainingClassIdAndTraineeIdAndIsActiveTrue(classId, trainee.id())) {
                errors.add(new RowError(rowNumber, "Trainee (" + email + ") is already enrolled in this class"));
                failureCount++;
                continue;
            }


            // 4. Enroll
            Enrollment enrollment = Enrollment.builder()
                    .trainingClass(trainingClass)
                    .traineeId(trainee.id())
                    .traineeCode(trainee.traineeCode())
                    .traineeName(trainee.fullName())
                    .traineeEmail(trainee.email())
                    .traineeAccount(trainee.account())
                    .status(EnrollmentStatus.ACTIVE)
                    .enrolledDate(LocalDate.now())
                    .build();

            enrollmentRepository.save(enrollment);
            successCount++;
        }

        if (successCount > 0) {
            classActivityService.recordHistory(trainingClass, ClassActivityAction.TRAINEE_ENROLLED,
                    "has imported " + successCount + " trainees into class.", null);
        }

        result.setSuccessCount(successCount);
        result.setFailureCount(failureCount);
        result.setErrors(errors);
        return result;
    }

    private String getField(Map<String, String> row, String... possibleKeys) {
        for (String key : possibleKeys) {
            if (row.containsKey(key) && row.get(key) != null) {
                return row.get(key).trim();
            }
            for (Map.Entry<String, String> entry : row.entrySet()) {
                if (entry.getKey().equalsIgnoreCase(key) && entry.getValue() != null) {
                    return entry.getValue().trim();
                }
            }
        }
        return null;
    }

    @Override
    public void downloadTraineeTemplate(HttpServletResponse response) throws IOException {
        try (Workbook workbook = new XSSFWorkbook()) {
            Sheet sheet = workbook.createSheet("Trainees");
            Row headerRow = sheet.createRow(0);
            String[] headers = {
                    "User Type", "User Code", "Email", "First Name", "Last Name",
                    "Department", "Level", "Skills", "Phone"
            };
            for (int i = 0; i < headers.length; i++) {
                headerRow.createCell(i).setCellValue(headers[i]);
            }

            Row sampleRow = sheet.createRow(1);
            sampleRow.createCell(0).setCellValue("TRAINEE");
            sampleRow.createCell(1).setCellValue("TR-2026-001");
            sampleRow.createCell(2).setCellValue("sample.trainee@example.com");
            sampleRow.createCell(3).setCellValue("Van An");
            sampleRow.createCell(4).setCellValue("Nguyen");
            sampleRow.createCell(5).setCellValue("IT");
            sampleRow.createCell(6).setCellValue("Fresher");
            sampleRow.createCell(7).setCellValue("Java, Spring");
            sampleRow.createCell(8).setCellValue("0901234567");

            for (int i = 0; i < headers.length; i++) {
                sheet.autoSizeColumn(i);
            }

            response.setContentType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
            response.setHeader("Content-Disposition", "attachment; filename=\"trainee_import_template.xlsx\"");
            response.setHeader("Access-Control-Expose-Headers", "Content-Disposition");

            workbook.write(response.getOutputStream());
        }
    }
}
