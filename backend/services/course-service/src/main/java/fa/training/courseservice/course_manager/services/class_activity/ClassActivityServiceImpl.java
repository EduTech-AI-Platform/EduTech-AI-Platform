package fa.training.courseservice.course_manager.services.class_activity;

import fa.training.courseservice.base.crud.spec.AutoSpecBuilder;
import fa.training.courseservice.base.crud.validation.ValidationContext;
import fa.training.courseservice.course_manager.dtos.requests.ClassActivityRequest;
import fa.training.courseservice.course_manager.dtos.responses.ClassActivityResponse;
import fa.training.courseservice.course_manager.entites.*;
import fa.training.courseservice.course_manager.enums.*;
import fa.training.courseservice.course_manager.mapper.ClassActivityMapper;
import fa.training.courseservice.course_manager.repositories.*;
import fa.training.courseservice.course_manager.utils.ClassActivityFilter;
import fa.training.courseservice.exception.*;
import fa.training.courseservice.security.CurrentActor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.access.AccessDeniedException;
import fa.training.courseservice.usermanagement.integration.UserDirectoryClient;
import fa.training.courseservice.usermanagement.rbac.authorization.PermissionAuthorizationService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.data.domain.AuditorAware;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.annotation.*;
import java.time.LocalDateTime;
import java.util.*;

@Service @Transactional public class ClassActivityServiceImpl implements ClassActivityService {
    private final ClassActivityRepository activities;
    private final TrainingClassRepository classes;
    private final UserDirectoryClient userDirectoryClient;
    private final ClassActivityMapper mapper;
    private final AuditorAware<Long> auditor;
    private final PermissionAuthorizationService authorization;
    private final AutoSpecBuilder specs;
    private final ClassStaffRepository classStaffRepository;

    @Autowired
    public ClassActivityServiceImpl(ClassActivityRepository activities, TrainingClassRepository classes,
                                  UserDirectoryClient userDirectoryClient, ClassActivityMapper mapper, AuditorAware<Long> auditor,
                                  PermissionAuthorizationService authorization, AutoSpecBuilder specs,
                                  ClassStaffRepository classStaffRepository) {
        this.activities = activities;
        this.classes = classes;
        this.userDirectoryClient = userDirectoryClient;
        this.mapper = mapper;
        this.auditor = auditor;
        this.authorization = authorization;
        this.specs = specs;
        this.classStaffRepository = classStaffRepository;
    }

    public ClassActivityServiceImpl(ClassActivityRepository activities, TrainingClassRepository classes,
                                  UserDirectoryClient userDirectoryClient, ClassActivityMapper mapper, AuditorAware<Long> auditor,
                                  PermissionAuthorizationService authorization, AutoSpecBuilder specs) {
        this(activities, classes, userDirectoryClient, mapper, auditor, authorization, specs, null);
    }

    @Override @Transactional(readOnly = true)
    public Page<ClassActivityResponse> getActivities(Long classId, Set<ClassActivityType> types, int page, int size) {
        authorization.assertPermission("TRAINING_CLASS_READ");
        validatePage(page, size);
        findClass(classId);
        Set<ClassActivityType> selected = types == null ? EnumSet.allOf(ClassActivityType.class) : types;
        if (selected.isEmpty()) return Page.empty(PageRequest.of(page, size));
        Specification<ClassActivity> spec = (root, query, cb) -> cb.and(
                cb.equal(root.get("trainingClass").get("id"), classId), root.get("type").in(selected), cb.isTrue(root.get("isActive")));
        return activities.findAll(spec, PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt", "id")))
                .map(mapper::toResponse);
    }

    @Override @Transactional(readOnly = true)
    public Page<ClassActivityResponse> getAll(Pageable pageable, String search, ClassActivityFilter filter) {
        authorization.assertPermission("CLASS_ACTIVITY_READ");
        validatePage(pageable.getPageNumber(), pageable.getPageSize());
        ValidationContext ctx = new ValidationContext();
        Set<String> sortable = Set.of("id", "createdAt", "updatedAt", "type", "action", "actorDisplayName");
        for (Sort.Order order : pageable.getSort()) {
            if (!sortable.contains(order.getProperty())) ctx.add("sort", "Unsupported sort field");
        }
        ctx.throwIfErrors();
        Specification<ClassActivity> spec = accessibleSpec(buildSpec(search, filter));

        Sort sort = pageable.getSort().isSorted() ? pageable.getSort() : Sort.by(Sort.Direction.DESC, "createdAt");
        if (sort.getOrderFor("id") == null) sort = sort.and(Sort.by(Sort.Direction.DESC, "id"));
        return activities.findAll(spec, PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), sort)).map(mapper::toResponse);
    }

    @Override @Transactional(readOnly = true)
    public ClassActivityResponse getById(Long id) {
        authorization.assertPermission("CLASS_ACTIVITY_READ");
        requireId(id, "id");
        return mapper.toResponse(activities.findById(id).filter(e -> Boolean.TRUE.equals(e.getIsActive())).filter(a -> Boolean.TRUE.equals(a.getTrainingClass().getIsActive())).orElseThrow(() -> new ResourceNotFoundException("Activity not found")));
    }

    @Override
    public ClassActivityResponse createComment(Long classId, ClassActivityRequest request) {
        authorization.assertPermission("CLASS_ACTIVITY_CREATE");
        String content = commentContent(request);
        ValidationContext ctx = new ValidationContext();
        if (classId == null) ctx.add("trainingClassId", "Training class is required");
        ctx.throwIfErrors();
        Long actorId = currentActorId();
        ClassActivity activity = ClassActivity.builder().trainingClass(findClass(classId)).type(ClassActivityType.COMMENT)
                .actorId(actorId).content(content).build();
        activity.setActorDisplayName(displayName(actorId));
        return mapper.toResponse(activities.saveAndFlush(activity));
    }

    @Override
    public ClassActivityResponse updateComment(Long classId, Long id, ClassActivityRequest request) {
        authorization.assertPermission("CLASS_ACTIVITY_UPDATE");
        String content = commentContent(request);
        ClassActivity activity = commentInClass(classId, id);
        if (classId == null && request.getTrainingClassId() != null && !request.getTrainingClassId().equals(activity.getTrainingClass().getId())) {
            ValidationContext ctx = new ValidationContext();
            ctx.add("trainingClassId", "A comment cannot be moved to another training class");
            ctx.throwIfErrors();
        }
        activity.setContent(content);
        return mapper.toResponse(activities.saveAndFlush(activity));
    }

    @Override
    public void deleteComment(Long classId, Long id) {
        authorization.assertPermission("CLASS_ACTIVITY_DELETE");
        ClassActivity comment = commentInClass(classId, id);
        comment.setIsActive(false);
        activities.save(comment);
    }

    @Override @Transactional(propagation = Propagation.MANDATORY)
    public void recordHistory(TrainingClass trainingClass, ClassActivityAction action, String content, String reason) {
        saveHistory(trainingClass, action, content, reason, currentActorId());
    }

    @Override @Transactional(propagation = Propagation.MANDATORY)
    public void recordSystemHistory(TrainingClass trainingClass, ClassActivityAction action, String content, String reason) {
        saveHistory(trainingClass, action, content, reason, null);
    }

    @Override @Transactional(propagation = Propagation.MANDATORY)
    public void cleanupByClass(Long classId) {
        Specification<ClassActivity> owned = (root, query, cb) -> cb.equal(root.get("trainingClass").get("id"), classId);
        List<ClassActivity> existing = activities.findAll(owned);
        existing.forEach(activity -> activity.setIsActive(false));
        activities.saveAll(existing);
    }

    @Override @Transactional(readOnly = true)
    public List<ClassActivity> getForExport(String search, ClassActivityFilter filter) {
        authorization.assertPermission("CLASS_ACTIVITY_EXPORT");
        return activities.findAll(accessibleSpec(buildSpec(search, filter)), Sort.by(Sort.Direction.DESC, "createdAt", "id"));
    }

    private Specification<ClassActivity> accessibleSpec(Specification<ClassActivity> spec) {
        CurrentActor principal = CurrentActor.current().orElse(null);
        boolean isAdmin = principal != null && (principal.hasRole("ROLE_ADMIN") || principal.hasRole("ADMIN"));

        if (!isAdmin) {
            Long userId = principal != null && principal.userId() != null ? principal.userId() : -1L;
            List<Long> accessibleClassIds = classStaffRepository.findActivityAccessibleClassIds(userId);
            if (accessibleClassIds.isEmpty()) {
                boolean isTrainer = principal != null && (principal.hasRole("ROLE_TRAINER") || principal.hasRole("TRAINER"));
                if (isTrainer) {
                    throw new AccessDeniedException("Trainers are not permitted to view class activities.");
                }
                return spec.and((root, query, cb) -> cb.disjunction());
            }
            spec = spec.and((root, query, cb) -> root.get("trainingClass").get("id").in(accessibleClassIds));
        }
        return spec;
    }

    private Specification<ClassActivity> buildSpec(String search, ClassActivityFilter filter) {
        ValidationContext ctx = new ValidationContext();
        if (filter != null) {
            if (filter.getTrainingClassId() != null && filter.getTrainingClassId() <= 0)
                ctx.add("trainingClassId", "Class ID must be greater than 0");
            if (filter.getCreatedFrom() != null && filter.getCreatedBefore() != null
                    && !filter.getCreatedFrom().isBefore(filter.getCreatedBefore()))
                ctx.add("createdFrom", "Start time must be before end time");
            validateRange(ctx, filter.getCreatedRange(), "createdRange");
            validateRange(ctx, filter.getUpdatedRange(), "updatedRange");
        }
        ctx.throwIfErrors();
        Specification<ClassActivity> spec = (root, query, cb) -> cb.and(
                cb.isTrue(root.get("isActive")), cb.isTrue(root.get("trainingClass").get("isActive")));
        spec = spec.and(specs.build(filter));
        if (search != null && !search.isBlank()) {
            String pattern = "%" + search.trim().toLowerCase(Locale.ROOT) + "%";
            spec = spec.and((root, query, cb) -> cb.or(cb.like(cb.lower(root.get("content")), pattern),
                    cb.like(cb.lower(root.get("actorDisplayName")), pattern), cb.like(cb.lower(root.get("reason")), pattern)));
        }
        return spec;
    }

    private void saveHistory(TrainingClass trainingClass, ClassActivityAction action, String content, String reason, Long actorId) {
        ValidationContext ctx = new ValidationContext();
        if (trainingClass == null || trainingClass.getId() == null) ctx.add("trainingClassId", "Training class is required");
        if (action == null) ctx.add("action", "Activity action is required");
        if (content == null || content.isBlank()) ctx.add("content", "Description is required");
        ctx.throwIfErrors();
        activities.save(ClassActivity.builder().trainingClass(trainingClass).type(ClassActivityType.HISTORY)
                .actorId(actorId).actorDisplayName(displayName(actorId)).action(action).content(content).reason(reason).build());
    }

    private Long currentActorId() {
        return auditor.getCurrentAuditor().orElseThrow(() -> new BadCredentialsException("Authentication is required"));
    }

    private String displayName(Long actorId) {
        if (actorId == null) return "System";
        if (userDirectoryClient != null) {
            var userOpt = userDirectoryClient.findUserById(actorId);
            if (userOpt.isPresent()) {
                var u = userOpt.get();
                if (u.userCode() != null && !u.userCode().isBlank()) return u.userCode();
                if (u.fullName() != null && !u.fullName().isBlank()) return u.fullName();
                if (u.email() != null && !u.email().isBlank()) return u.email();
            }
        }
        return CurrentActor.current()
                .filter(a -> actorId.equals(a.userId()))
                .map(a -> a.displayName() != null && !a.displayName().isBlank() ? a.displayName() : a.email())
                .orElse(String.valueOf(actorId));
    }
    private TrainingClass findClass(Long id) {
        requireId(id, "classId");
        return classes.findById(id).filter(e -> Boolean.TRUE.equals(e.getIsActive())).orElseThrow(() -> new ResourceNotFoundException("Training class not found"));
    }
    private ClassActivity findActivity(Long id, ClassActivityType type) {
        return activities.findByIdAndType(id, type).filter(e -> Boolean.TRUE.equals(e.getIsActive())).filter(a -> Boolean.TRUE.equals(a.getTrainingClass().getIsActive())).orElseThrow(() -> new ResourceNotFoundException("Activity not found"));
    }
    private ClassActivity commentInClass(Long classId, Long id) {
        requireId(id, "commentId");
        if (classId != null) findClass(classId);
        ClassActivity activity = findActivity(id, ClassActivityType.COMMENT);
        if (classId != null && !classId.equals(activity.getTrainingClass().getId()))
            throw new ResourceNotFoundException("Comment not found in this training class");
        return activity;
    }
    private String commentContent(ClassActivityRequest request) {
        String content = request == null ? null : request.getContent();
        ValidationContext ctx = new ValidationContext();
        if (content == null || content.isBlank()) ctx.add("content", "Comment content is required");
        else if (content.length() > 2000) ctx.add("content", "Comment content must not exceed 2000 characters");
        ctx.throwIfErrors();
        return content;
    }
    private void requireId(Long id, String field) {
        ValidationContext ctx = new ValidationContext();
        if (id == null || id <= 0) ctx.add(field, "ID must be greater than 0");
        ctx.throwIfErrors();
    }
    private void validatePage(int page, int size) {
        ValidationContext ctx = new ValidationContext();
        if (page < 0) ctx.add("page", "Page must be greater than or equal to 0");
        if (size < 1 || size > 100) ctx.add("size", "Size must be between 1 and 100");
        ctx.throwIfErrors();
    }
    private void validateRange(ValidationContext ctx, List<LocalDateTime> range, String field) {
        if (range != null && (range.size() != 2 || range.get(0) == null || range.get(1) == null || range.get(0).isAfter(range.get(1))))
            ctx.add(field, "Provide a valid start and end time");
    }
}
