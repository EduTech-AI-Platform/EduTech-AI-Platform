package fa.training.userservice.usermanagement.managedtrainee;

import fa.training.userservice.exception.BadRequestException;
import fa.training.userservice.exception.ResourceNotFoundException;
import fa.training.userservice.usermanagement.managedtrainee.dto.InstructorOptionResponse;
import fa.training.userservice.usermanagement.managedtrainee.dto.ManagedTraineeResponse;
import fa.training.userservice.usermanagement.managedtrainee.dto.TeachingClassResponse;
import fa.training.userservice.usermanagement.managedtrainee.enums.ClassStatus;
import fa.training.userservice.usermanagement.managedtrainee.enums.EnrollmentStatus;
import fa.training.userservice.usermanagement.rbac.authorization.PermissionAuthorizationService;
import fa.training.userservice.usermanagement.rbac.trainee.Trainee;
import fa.training.userservice.usermanagement.rbac.trainee.TraineeRepository;
import fa.training.userservice.usermanagement.rbac.user.User;
import fa.training.userservice.usermanagement.rbac.user.UserRepository;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;

import static fa.training.userservice.usermanagement.managedtrainee.ManagedTraineeConstants.DEFAULT_CLASS_STATUSES;
import static fa.training.userservice.usermanagement.managedtrainee.ManagedTraineeConstants.DEFAULT_ENROLLMENT_STATUSES;
import static fa.training.userservice.usermanagement.managedtrainee.ManagedTraineeConstants.INSTRUCTOR_TRAINEE_READ;
import static fa.training.userservice.usermanagement.managedtrainee.ManagedTraineeConstants.MANAGING_ROLE_CODES;
import static fa.training.userservice.usermanagement.managedtrainee.ManagedTraineeConstants.MY_TRAINEE_READ;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ManagedTraineeServiceImpl implements ManagedTraineeService {

    static final Sort INSTRUCTOR_SORT = Sort.by(Sort.Order.asc("firstName"), Sort.Order.asc("lastName"),
            Sort.Order.asc("id"));
    static final int DEFAULT_PAGE_SIZE = 10;

    CourseQueryClient courseQueryClient;
    UserRepository userRepository;
    TraineeRepository traineeRepository;
    PermissionAuthorizationService authorization;

    @Override
    public List<TeachingClassResponse> getMyTeachingClasses(Long currentUserId, Collection<ClassStatus> classStatuses) {
        authorization.assertPermission(MY_TRAINEE_READ);
        return courseQueryClient.findTeachingClasses(
                requireCurrentUser(currentUserId),
                MANAGING_ROLE_CODES,
                normalize(classStatuses, DEFAULT_CLASS_STATUSES));
    }

    @Override
    public Page<ManagedTraineeResponse> getMyClassTrainees(Long currentUserId, Long classId,
                                                           Collection<EnrollmentStatus> enrollmentStatuses,
                                                           String search, Pageable pageable) {
        assertCurrentUserManages(currentUserId, classId);
        Page<ManagedTraineeResponse> page = courseQueryClient.findClassTrainees(
                classId, normalize(enrollmentStatuses, DEFAULT_ENROLLMENT_STATUSES), search, pageable);
        enrichTrainees(page.getContent());
        return page;
    }

    @Override
    public List<ManagedTraineeResponse> getMyClassTraineesForExport(Long currentUserId, Long classId,
                                                                    Collection<EnrollmentStatus> enrollmentStatuses,
                                                                    String search) {
        assertCurrentUserManages(currentUserId, classId);
        List<ManagedTraineeResponse> list = courseQueryClient.findAllClassTrainees(
                classId, normalize(enrollmentStatuses, DEFAULT_ENROLLMENT_STATUSES), search);
        enrichTrainees(list);
        return list;
    }

    @Override
    public Page<InstructorOptionResponse> searchInstructors(String search, Pageable pageable) {
        authorization.assertPermission(INSTRUCTOR_TRAINEE_READ);
        List<Long> instructorUserIds = courseQueryClient.findInstructorUserIds(MANAGING_ROLE_CODES);
        if (instructorUserIds.isEmpty()) {
            return Page.empty(pageable == null ? PageRequest.of(0, DEFAULT_PAGE_SIZE) : pageable);
        }

        Specification<User> spec = authorization.applyDataScope(
                instructorSpec(instructorUserIds, search), User.class, INSTRUCTOR_TRAINEE_READ);
        Pageable pageRequest = PageRequest.of(pageNumber(pageable), pageSize(pageable), INSTRUCTOR_SORT);
        Page<User> users = userRepository.findAll(spec, pageRequest);

        List<Long> userIds = users.getContent().stream().map(User::getId).toList();
        Map<Long, Long> classCounts = courseQueryClient.countClassesByUserIds(userIds, MANAGING_ROLE_CODES);

        return users.map(user -> InstructorOptionResponse.builder()
                .userId(user.getId())
                .userCode(user.getUserCode())
                .fullName(user.getFullName())
                .email(user.getEmail())
                .userType(user.getUserType())
                .teachingClassCount(classCounts.getOrDefault(user.getId(), 0L))
                .build());
    }

    @Override
    public List<TeachingClassResponse> getInstructorTeachingClasses(Long instructorUserId,
                                                                    Collection<ClassStatus> classStatuses) {
        User instructor = requireAccessibleInstructor(instructorUserId);
        return courseQueryClient.findTeachingClasses(
                instructor.getId(), MANAGING_ROLE_CODES, normalize(classStatuses, DEFAULT_CLASS_STATUSES));
    }

    @Override
    public Page<ManagedTraineeResponse> getInstructorClassTrainees(Long instructorUserId, Long classId,
                                                                   Collection<EnrollmentStatus> enrollmentStatuses,
                                                                   String search, Pageable pageable) {
        assertInstructorManages(instructorUserId, classId);
        Page<ManagedTraineeResponse> page = courseQueryClient.findClassTrainees(
                classId, normalize(enrollmentStatuses, DEFAULT_ENROLLMENT_STATUSES), search, pageable);
        enrichTrainees(page.getContent());
        return page;
    }

    @Override
    public List<ManagedTraineeResponse> getInstructorClassTraineesForExport(Long instructorUserId, Long classId,
                                                                            Collection<EnrollmentStatus> enrollmentStatuses,
                                                                            String search) {
        assertInstructorManages(instructorUserId, classId);
        List<ManagedTraineeResponse> list = courseQueryClient.findAllClassTrainees(
                classId, normalize(enrollmentStatuses, DEFAULT_ENROLLMENT_STATUSES), search);
        enrichTrainees(list);
        return list;
    }

    private void enrichTrainees(List<ManagedTraineeResponse> rows) {
        if (rows == null || rows.isEmpty()) {
            return;
        }
        List<Long> traineeIds = rows.stream()
                .map(ManagedTraineeResponse::getTraineeId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (traineeIds.isEmpty()) {
            return;
        }
        Map<Long, Trainee> byId = traineeRepository.findAllById(traineeIds).stream()
                .collect(Collectors.toMap(Trainee::getId, Function.identity()));
        for (ManagedTraineeResponse row : rows) {
            Trainee trainee = row.getTraineeId() == null ? null : byId.get(row.getTraineeId());
            if (trainee != null) {
                row.setTraineeCode(trainee.getUserCode());
                row.setFullName(trainee.getFullName());
                row.setEmail(trainee.getEmail());
                row.setFptAccount(trainee.getAccount());
            }
        }
    }

    private Long requireCurrentUser(Long currentUserId) {
        if (currentUserId == null) {
            throw new AccessDeniedException("Authentication is required");
        }
        return currentUserId;
    }

    private void assertCurrentUserManages(Long currentUserId, Long classId) {
        authorization.assertPermission(MY_TRAINEE_READ);
        Long userId = requireCurrentUser(currentUserId);
        if (!isManaging(classId, userId)) {
            throw new AccessDeniedException("You are not a trainer of this class");
        }
    }

    private User requireAccessibleInstructor(Long instructorUserId) {
        authorization.assertPermission(INSTRUCTOR_TRAINEE_READ);
        if (instructorUserId == null) {
            throw new BadRequestException("Instructor id is required");
        }
        User instructor = userRepository.findById(instructorUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + instructorUserId));
        authorization.assertEntityScope(INSTRUCTOR_TRAINEE_READ, instructor);
        return instructor;
    }

    private void assertInstructorManages(Long instructorUserId, Long classId) {
        User instructor = requireAccessibleInstructor(instructorUserId);
        if (!isManaging(classId, instructor.getId())) {
            throw new ResourceNotFoundException(
                    "Class " + classId + " is not managed by instructor " + instructorUserId);
        }
    }

    private boolean isManaging(Long classId, Long userId) {
        if (classId == null) {
            throw new BadRequestException("Class id is required");
        }
        return courseQueryClient.existsManagingAssignment(classId, userId, MANAGING_ROLE_CODES);
    }

    private Specification<User> instructorSpec(List<Long> instructorUserIds, String search) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(root.get("id").in(instructorUserIds));
            predicates.add(cb.isTrue(root.<Boolean>get("isActive")));
            if (StringUtils.hasText(search)) {
                String pattern = "%" + search.trim().toLowerCase(Locale.ROOT) + "%";
                Expression<String> fullName = cb.concat(
                        cb.concat(cb.coalesce(root.<String>get("firstName"), ""), " "),
                        cb.coalesce(root.<String>get("lastName"), ""));
                predicates.add(cb.or(
                        cb.like(cb.lower(root.<String>get("userCode")), pattern),
                        cb.like(cb.lower(root.<String>get("email")), pattern),
                        cb.like(cb.lower(fullName), pattern)
                ));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    static <T> List<T> normalize(Collection<T> requested, List<T> defaults) {
        if (requested == null) {
            return defaults;
        }
        List<T> values = requested.stream().filter(Objects::nonNull)
                .collect(Collectors.toCollection(LinkedHashSet::new)).stream().toList();
        return values.isEmpty() ? defaults : values;
    }

    private static int pageNumber(Pageable pageable) {
        return pageable == null || pageable.isUnpaged() ? 0 : pageable.getPageNumber();
    }

    private static int pageSize(Pageable pageable) {
        return pageable == null || pageable.isUnpaged() ? DEFAULT_PAGE_SIZE : pageable.getPageSize();
    }
}
