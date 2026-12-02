package fa.training.courseservice.course_manager.services.enrollment;

import fa.training.courseservice.course_manager.services.class_activity.ClassActivityService;
import fa.training.courseservice.course_manager.enums.ClassActivityAction;
import fa.training.courseservice.base.crud.domain.BaseCrudRepository;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.course_manager.base.BaseMultiCrudMapper;
import fa.training.courseservice.course_manager.base.BaseMultiCrudServiceImpl;
import fa.training.courseservice.course_manager.dtos.requests.EnrollmentRequest;
import fa.training.courseservice.course_manager.dtos.responses.EnrollmentDetailResponse;
import fa.training.courseservice.course_manager.dtos.responses.EnrollmentSummaryResponse;
import fa.training.courseservice.course_manager.entites.Enrollment;
import fa.training.courseservice.course_manager.mapper.EnrollmentMapper;
import fa.training.courseservice.course_manager.repositories.EnrollmentRepository;
import fa.training.courseservice.course_manager.repositories.ClassStaffRepository;
import fa.training.courseservice.security.CurrentActor;
import fa.training.courseservice.base.crud.CrudAction;
import fa.training.courseservice.course_manager.repositories.TrainingClassRepository;
import fa.training.courseservice.course_manager.enums.ClassStatus;
import fa.training.courseservice.course_manager.enums.EnrollmentStatus;
import fa.training.courseservice.course_manager.utils.EnrollmentFilter;
import fa.training.courseservice.usermanagement.integration.UserDirectoryClient;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.experimental.NonFinal;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import fa.training.courseservice.course_manager.dtos.requests.ClassTransferRequest;
import fa.training.courseservice.course_manager.dtos.requests.EnrollmentStatusChangeRequest;
import fa.training.courseservice.course_manager.entites.TrainingClass;
import fa.training.courseservice.exception.ResourceNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Arrays;
import java.util.Objects;
import fa.training.courseservice.course_manager.dtos.responses.ClassTraineeRosterResponse;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;

@Service
@Transactional
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class EnrollmentServiceImpl
        extends BaseMultiCrudServiceImpl<Enrollment, Long, EnrollmentRequest, EnrollmentSummaryResponse, EnrollmentDetailResponse, EnrollmentFilter>
        implements EnrollmentService {

    EnrollmentMapper enrollmentMapper;
    EnrollmentRepository enrollmentRepository;
    ClassActivityService classActivityService;

    @PersistenceContext
    @NonFinal
    EntityManager entityManager;
    @NonFinal
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    fa.training.courseservice.course_manager.events.CourseDomainEventPublisher eventPublisher;
    TrainingClassRepository trainingClassRepository;
    UserDirectoryClient userDirectoryClient;
    ClassStaffRepository classStaffRepository;

    @Override
    public Page<EnrollmentSummaryResponse> getAll(Pageable pageable, String search, EnrollmentFilter filter) {
        checkPermission(CrudAction.READ);

        Specification<Enrollment> spec = Specification.unrestricted();
        Specification<Enrollment> filterSpec = autoSpecBuilder.build(filter);
        Specification<Enrollment> searchSpec = buildSearchSpec(search);

        if (filterSpec != null) spec = spec.and(filterSpec);
        if (searchSpec != null) spec = spec.and(searchSpec);

        CurrentActor principal = CurrentActor.current().orElse(null);
        boolean isAdmin = principal != null && (principal.hasRole("ROLE_ADMIN") || principal.hasRole("ADMIN"));

        if (!isAdmin) {
            Long userId = principal != null && principal.userId() != null ? principal.userId() : -1L;
            List<Long> assignedIds = classStaffRepository.findClassIdsByUserId(userId);
            if (assignedIds.isEmpty()) {
                return Page.empty(pageable);
            }
            spec = spec.and((root, query, cb) -> root.get("trainingClass").get("id").in(assignedIds));
        }

        return enrollmentRepository.findAll(spec, pageable)
                .map(enrollmentMapper::toSummaryResponse);
    }

    @Override
    protected BaseCrudRepository<Enrollment, Long> getRepository() {
        return enrollmentRepository;
    }

    @Override
    protected BaseMultiCrudMapper<Enrollment, EnrollmentRequest, EnrollmentSummaryResponse, EnrollmentDetailResponse> getMapper() {
        return enrollmentMapper;
    }

    @Override
    protected String[] searchableFields() {
        return new String[]{"statusReason"};
    }

    @Override
    protected Enrollment resolveCreateEntity(Enrollment entity) {
        if (!Boolean.TRUE.equals(entity.getIsActive())) return entity;
        return enrollmentRepository.findByTrainingClassIdAndTraineeId(
                entity.getTrainingClass().getId(), entity.getTraineeId())
                .filter(existing -> Boolean.FALSE.equals(existing.getIsActive()))
                .map(existing -> {
                    existing.setStatus(entity.getStatus());
                    existing.setEnrolledDate(entity.getEnrolledDate());
                    existing.setEndedDate(entity.getEndedDate());
                    existing.setStatusReason(entity.getStatusReason());
                    existing.setIsActive(true);
                    return existing;
                }).orElse(entity);
    }

    @Override
    protected void beforeCreate(Enrollment entity, EnrollmentRequest request, ValidationContext ctx) {
        resolveRelationsAndValidate(entity, request, ctx, false);
    }

    @Override
    protected void beforeUpdate(Enrollment entity, EnrollmentRequest request, ValidationContext ctx) {
        resolveRelationsAndValidate(entity, request, ctx, true);
    }

    @Override
    protected void afterCreate(Enrollment entity, EnrollmentRequest request) {
        classActivityService.recordHistory(entity.getTrainingClass(), ClassActivityAction.ENROLLMENT_CREATED,
                "has enrolled trainee #" + entity.getTraineeId() + " (enrollment #" + entity.getId()
                        + ", status: " + entity.getStatus() + ", enrolledDate: " + entity.getEnrolledDate() + ").", null);
        if (eventPublisher != null) {
            eventPublisher.publishEnrollmentChanged(entity.getId(), entity.getTrainingClass().getId(), entity.getTraineeId(),
                    entity.getStatus() != null ? entity.getStatus().name() : null);
        }
    }

    @Override
    public EnrollmentDetailResponse update(Long id, EnrollmentRequest request) {
        checkPermission(CrudAction.UPDATE);
        Enrollment entity = enrollmentRepository.findById(id).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Enrollment not found with id: " + id));
        TrainingClass previousClass = entity.getTrainingClass();
        List<Object> before = enrollmentState(entity);
        EnrollmentDetailResponse response = super.update(id, request);
        List<Object> after = enrollmentState(entity);
        String[] fields = {"trainingClassId", "traineeId", "status", "enrolledDate", "endedDate", "statusReason"};
        List<String> changes = new ArrayList<>();
        for (int i = 0; i < fields.length; i++) {
            if (!Objects.equals(before.get(i), after.get(i))) {
                changes.add(fields[i] + ": " + before.get(i) + " -> " + after.get(i));
            }
        }
        if (!changes.isEmpty()) {
            String content = "has updated enrollment #" + id + ": " + String.join("; ", changes);
            classActivityService.recordHistory(previousClass, ClassActivityAction.ENROLLMENT_UPDATED, content, request.getStatusReason());
            if (!previousClass.getId().equals(entity.getTrainingClass().getId())) {
                classActivityService.recordHistory(entity.getTrainingClass(), ClassActivityAction.ENROLLMENT_UPDATED, content, request.getStatusReason());
            }
        }
        return response;
    }

    private List<Object> enrollmentState(Enrollment entity) {
        return Arrays.asList(entity.getTrainingClass().getId(), entity.getTraineeId(), entity.getStatus(),
                entity.getEnrolledDate(), entity.getEndedDate(), entity.getStatusReason());
    }

    @Override
    protected void beforeDelete(Enrollment entity) {
        classActivityService.recordHistory(entity.getTrainingClass(), ClassActivityAction.ENROLLMENT_DELETED,
                "has removed trainee #" + entity.getTraineeId() + " (enrollment #" + entity.getId() + ").", null);
        entityManager.flush();
        entityManager.createQuery("update Attendance e set e.isActive = false where e.enrollment.id = :id and e.isActive = true")
                .setParameter("id", entity.getId()).executeUpdate();
        entityManager.createQuery("update EnrollmentMilestone e set e.isActive = false where e.enrollment.id = :id and e.isActive = true")
                .setParameter("id", entity.getId()).executeUpdate();
    }

    private void resolveRelationsAndValidate(Enrollment entity, EnrollmentRequest request, ValidationContext ctx, boolean isUpdate) {
        Long classId = request.getTrainingClassId() != null ? request.getTrainingClassId() : (entity.getTrainingClass() != null ? entity.getTrainingClass().getId() : null);
        Long traineeId = request.getTraineeId() != null ? request.getTraineeId() : entity.getTraineeId();

        // 1. Unique constraint: a trainee cannot be enrolled in the same class twice
        if (classId != null && traineeId != null) {
            boolean duplicate = isUpdate
                    ? enrollmentRepository.existsByTrainingClassIdAndTraineeIdAndIdNotAndIsActiveTrue(classId, traineeId, entity.getId())
                    : enrollmentRepository.existsByTrainingClassIdAndTraineeIdAndIsActiveTrue(classId, traineeId);
            if (duplicate) {
                ctx.add("traineeId", "Trainee is already enrolled in this training class");
            }
        }

        EnrollmentStatus status = request.getStatus() != null ? request.getStatus() : entity.getStatus();
        if (status == EnrollmentStatus.ACTIVE && traineeId != null) {
            boolean alreadyActive = isUpdate
                    ? enrollmentRepository.existsByTraineeIdAndStatusAndIdNotAndIsActiveTrue(traineeId, EnrollmentStatus.ACTIVE, entity.getId())
                    : enrollmentRepository.existsByTraineeIdAndStatusAndIsActiveTrue(traineeId, EnrollmentStatus.ACTIVE);
            if (alreadyActive) {
                ctx.add("traineeId", "Học viên đang học ở một lớp khác (ACTIVE). Vui lòng dùng chức năng chuyển lớp.");
            }
        }

        // 2. Date validations
        LocalDate enrolledDate = request.getEnrolledDate() != null ? request.getEnrolledDate() : entity.getEnrolledDate();
        LocalDate endedDate = request.getEndedDate() != null ? request.getEndedDate() : entity.getEndedDate();

        if (enrolledDate != null && endedDate != null && endedDate.isBefore(enrolledDate)) {
            ctx.add("endedDate", "Ended date cannot be earlier than enrolled date");
        }

        // 3. Status consistency validations
        String statusReason = request.getStatusReason() != null ? request.getStatusReason() : entity.getStatusReason();

        if (status == EnrollmentStatus.DEFERRED || status == EnrollmentStatus.DROPPED_OUT) {
            if (statusReason == null || statusReason.trim().isEmpty()) {
                ctx.add("statusReason", "Status reason is required when status is " + status);
            }
            if (endedDate == null) {
                ctx.add("endedDate", "Ended date is required when status is " + status);
            }
        } else if ((status == EnrollmentStatus.PASSED || status == EnrollmentStatus.FAILED) && endedDate == null) {
            ctx.add("endedDate", "Ended date is required when status is " + status);
        }

        // 4. Training class validation (Status, schedule, and soft capacity)
        if (request.getTrainingClassId() != null) {
            trainingClassRepository.findById(request.getTrainingClassId()).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                    .ifPresentOrElse(
                            trainingClass -> {
                                entity.setTrainingClass(trainingClass);

                                if (trainingClass.getStatus() == ClassStatus.CANCELLED) {
                                    ctx.add("trainingClassId", "Cannot enroll into a cancelled class");
                                }
                                if (!isUpdate && trainingClass.getStatus() == ClassStatus.COMPLETED) {
                                    ctx.add("trainingClassId", "Cannot enroll into an already completed class");
                                }
                                if (enrolledDate != null && trainingClass.getExpectedEndDate() != null
                                        && enrolledDate.isAfter(trainingClass.getExpectedEndDate())) {
                                    ctx.add("enrolledDate", "Enrolled date cannot be after class expected end date (" + trainingClass.getExpectedEndDate() + ")");
                                }
                                // Soft advisory: plannedTraineeCount is handled as warning on frontend, not hard blocked here
                            },
                            () -> ctx.add("trainingClassId", "Training class not found with id: " + request.getTrainingClassId())
                    );
        }

        // 5. Trainee validation (Active status & Academic status)
        if (request.getTraineeId() != null) {
            userDirectoryClient.findTraineeById(request.getTraineeId())
                    .ifPresentOrElse(
                            trainee -> {
                                entity.setTraineeId(trainee.id());
                                entity.setTraineeCode(trainee.traineeCode());
                                entity.setTraineeName(trainee.fullName());
                                entity.setTraineeEmail(trainee.email());
                                entity.setTraineeAccount(trainee.account());

                                if (Boolean.FALSE.equals(trainee.isActive())) {
                                    ctx.add("traineeId", "Cannot enroll an inactive trainee");
                                }
                                if ("DROPPED_OUT".equalsIgnoreCase(trainee.academicStatus())) {
                                    ctx.add("traineeId", "Cannot enroll a trainee whose academic status is DROPPED_OUT");
                                }
                            },
                            () -> ctx.add("traineeId", "Trainee not found with id: " + request.getTraineeId())
                    );
        }
    }

    @Override
    public Page<ClassTraineeRosterResponse> getClassRoster(Long trainingClassId, EnrollmentStatus status, String search, Pageable pageable) {
        Specification<Enrollment> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("trainingClass").get("id"), trainingClassId));

            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }

            if (search != null && !search.isBlank()) {
                String pattern = "%" + search.trim().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("traineeCode")), pattern),
                        cb.like(cb.lower(root.get("traineeAccount")), pattern),
                        cb.like(cb.lower(root.get("traineeName")), pattern),
                        cb.like(cb.lower(root.get("traineeEmail")), pattern)
                ));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<Enrollment> page = enrollmentRepository.findAll(spec.and((root, query, cb) -> cb.isTrue(root.get("isActive"))), pageable);
        List<Long> traineeIds = page.getContent().stream().map(Enrollment::getTraineeId).filter(Objects::nonNull).distinct().toList();
        var traineesById = userDirectoryClient.findTraineesByIds(traineeIds);
        return page.map(e -> toRosterResponse(e, traineesById.get(e.getTraineeId())));
    }

    private ClassTraineeRosterResponse toRosterResponse(Enrollment entity, UserDirectoryClient.TraineeSummary t) {
        String fullName = t != null && t.fullName() != null && !t.fullName().isBlank()
                ? t.fullName()
                : entity.getTraineeName();
        if ((fullName == null || fullName.isBlank()) && t != null && t.userCode() != null) {
            fullName = t.userCode();
        }

        return ClassTraineeRosterResponse.builder()
                .id(entity.getId())
                .traineeId(entity.getTraineeId())
                .traineeCode(t != null && t.traineeCode() != null ? t.traineeCode() : entity.getTraineeCode())
                .fullName(fullName)
                .fptAccount(t != null && t.account() != null ? t.account() : entity.getTraineeAccount())
                .personalEmail(t != null && t.email() != null ? t.email() : entity.getTraineeEmail())
                .phone(t != null ? t.phone() : null)
                .status(entity.getStatus())
                .enrolledDate(entity.getEnrolledDate())
                .endedDate(entity.getEndedDate())
                .statusReason(entity.getStatusReason())
                .build();
    }

    @Override
    public EnrollmentDetailResponse changeStatus(Long enrollmentId, EnrollmentStatusChangeRequest req) {
        Enrollment entity = enrollmentRepository.findById(enrollmentId).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Enrollment not found with id: " + enrollmentId));

        EnrollmentStatus current = entity.getStatus();
        EnrollmentStatus next = req.getStatus();

        if (current == next) {
            return enrollmentMapper.toDetailResponse(entity);
        }

        // Terminal states check
        if (current == EnrollmentStatus.DROPPED_OUT && next != EnrollmentStatus.ACTIVE) {
            throw new IllegalArgumentException("Học viên đã thôi học (DROPPED_OUT) chỉ có thể tái nhập học (ACTIVE).");
        }
        if (current == EnrollmentStatus.PASSED || current == EnrollmentStatus.FAILED) {
            throw new IllegalArgumentException("Không thể thay đổi trạng thái của học viên đã kết thúc khóa học (" + current + ").");
        }
        if (current == EnrollmentStatus.TRANSFERRED) {
            throw new IllegalArgumentException("Không thể thay đổi trạng thái của học viên đã chuyển lớp (TRANSFERRED).");
        }

        // Mandatory fields for Deferred / Dropped Out
        if (next == EnrollmentStatus.DEFERRED || next == EnrollmentStatus.DROPPED_OUT) {
            if (req.getStatusReason() == null || req.getStatusReason().isBlank()) {
                throw new IllegalArgumentException("Lý do là bắt buộc khi chuyển sang trạng thái " + next);
            }
            if (req.getEndedDate() == null) {
                throw new IllegalArgumentException("Ngày kết thúc là bắt buộc khi chuyển sang trạng thái " + next);
            }
        }

        entity.setStatus(next);
        if (req.getEndedDate() != null) {
            entity.setEndedDate(req.getEndedDate());
        }
        if (req.getStatusReason() != null) {
            entity.setStatusReason(req.getStatusReason());
        }
        if (next == EnrollmentStatus.ACTIVE) {
            entity.setEndedDate(null);
        }

        Enrollment saved = enrollmentRepository.save(entity);
        if (current != next) {
            classActivityService.recordHistory(entity.getTrainingClass(), ClassActivityAction.ENROLLMENT_STATUS_CHANGED,
                    "has changed enrollment #" + entity.getId() + " status from " + current + " to " + next + ".", req.getStatusReason());
            if (eventPublisher != null) {
                eventPublisher.publishEnrollmentChanged(saved.getId(), saved.getTrainingClass().getId(), saved.getTraineeId(), next.name());
            }
        }
        return enrollmentMapper.toDetailResponse(saved);
    }

    @Override
    public EnrollmentDetailResponse transferClass(Long enrollmentId, ClassTransferRequest req) {
        Enrollment source = enrollmentRepository.findById(enrollmentId).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Enrollment not found with id: " + enrollmentId));

        if (source.getStatus() != EnrollmentStatus.ACTIVE) {
            throw new IllegalArgumentException("Chỉ có thể chuyển lớp cho học viên đang ở trạng thái ACTIVE.");
        }

        TrainingClass targetClass = trainingClassRepository.findById(req.getTargetClassId()).filter(e -> Boolean.TRUE.equals(e.getIsActive()))
                .orElseThrow(() -> new ResourceNotFoundException("Target training class not found with id: " + req.getTargetClassId()));

        if (targetClass.getStatus() == ClassStatus.CANCELLED || targetClass.getStatus() == ClassStatus.COMPLETED) {
            throw new IllegalArgumentException("Không thể chuyển vào lớp đã hủy hoặc đã hoàn thành.");
        }

        if (enrollmentRepository.existsByTrainingClassIdAndTraineeIdAndIsActiveTrue(targetClass.getId(), source.getTraineeId())) {
            throw new IllegalArgumentException("Học viên đã có trong danh sách của lớp đích.");
        }

        LocalDate transferDate = req.getTransferDate() != null ? req.getTransferDate() : LocalDate.now();

        // 1. Update source enrollment to TRANSFERRED
        source.setStatus(EnrollmentStatus.TRANSFERRED);
        source.setEndedDate(transferDate);
        String reasonText = req.getReason() != null && !req.getReason().isBlank() ? ": " + req.getReason() : "";
        source.setStatusReason("Chuyển sang lớp " + targetClass.getCode() + reasonText);
        enrollmentRepository.save(source);

        // 2. Create new target enrollment in ACTIVE status
        Enrollment targetEnrollment = Enrollment.builder()
                .trainingClass(targetClass)
                .traineeId(source.getTraineeId())
                .traineeCode(source.getTraineeCode())
                .traineeName(source.getTraineeName())
                .traineeEmail(source.getTraineeEmail())
                .traineeAccount(source.getTraineeAccount())
                .status(EnrollmentStatus.ACTIVE)
                .enrolledDate(transferDate)
                .statusReason("Tiếp nhận chuyển từ lớp " + source.getTrainingClass().getCode() + reasonText)
                .build();

        Enrollment savedTarget = enrollmentRepository.save(resolveCreateEntity(targetEnrollment));
        classActivityService.recordHistory(source.getTrainingClass(), ClassActivityAction.ENROLLMENT_TRANSFERRED,
                "has transferred trainee #" + source.getTraineeId() + " to class " + targetClass.getCode() + ".", req.getReason());
        classActivityService.recordHistory(targetClass, ClassActivityAction.ENROLLMENT_TRANSFERRED,
                "has received trainee #" + source.getTraineeId() + " from class " + source.getTrainingClass().getCode() + ".", req.getReason());
        if (eventPublisher != null) {
            eventPublisher.publishEnrollmentChanged(source.getId(), source.getTrainingClass().getId(), source.getTraineeId(), EnrollmentStatus.TRANSFERRED.name());
            eventPublisher.publishEnrollmentChanged(savedTarget.getId(), targetClass.getId(), savedTarget.getTraineeId(), EnrollmentStatus.ACTIVE.name());
        }
        return enrollmentMapper.toDetailResponse(savedTarget);
    }
}
