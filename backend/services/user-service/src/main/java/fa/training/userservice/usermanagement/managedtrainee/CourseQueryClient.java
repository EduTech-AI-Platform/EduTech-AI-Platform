package fa.training.userservice.usermanagement.managedtrainee;

import fa.training.userservice.usermanagement.managedtrainee.dto.ManagedTraineeResponse;
import fa.training.userservice.usermanagement.managedtrainee.dto.TeachingClassResponse;
import fa.training.userservice.usermanagement.managedtrainee.enums.ClassStatus;
import fa.training.userservice.usermanagement.managedtrainee.enums.EnrollmentStatus;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;

import java.util.Collection;
import java.util.List;
import java.util.Map;

@Slf4j
@Component
public class CourseQueryClient {

    private final RestClient restClient;
    private final String internalToken;

    public CourseQueryClient(
            @Value("${app.course-service.base-url:http://localhost:5010}") String baseUrl,
            @Value("${app.internal.token:local-dev-token}") String internalToken
    ) {
        this.restClient = RestClient.builder().baseUrl(baseUrl).build();
        this.internalToken = internalToken;
    }

    public boolean existsManagingAssignment(Long classId, Long userId, Collection<String> roleCodes) {
        try {
            String uri = UriComponentsBuilder.fromPath("/api/internal/managed-trainees/managing-check")
                    .queryParam("classId", classId)
                    .queryParam("userId", userId)
                    .queryParam("roleCodes", roleCodes)
                    .toUriString();
            Boolean result = restClient.get()
                    .uri(uri)
                    .header("X-Internal-Token", internalToken)
                    .retrieve()
                    .body(Boolean.class);
            return Boolean.TRUE.equals(result);
        } catch (Exception ex) {
            log.warn("Unable to check managing assignment via course-service: {}", ex.getMessage());
            return false;
        }
    }

    public Map<Long, Long> countClassesByUserIds(Collection<Long> userIds, Collection<String> roleCodes) {
        if (userIds == null || userIds.isEmpty()) {
            return Map.of();
        }
        try {
            String uri = UriComponentsBuilder.fromPath("/api/internal/managed-trainees/class-counts")
                    .queryParam("userIds", userIds)
                    .queryParam("roleCodes", roleCodes)
                    .toUriString();
            Map<Long, Long> result = restClient.get()
                    .uri(uri)
                    .header("X-Internal-Token", internalToken)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
            return result == null ? Map.of() : result;
        } catch (Exception ex) {
            log.warn("Unable to load class counts via course-service: {}", ex.getMessage());
            return Map.of();
        }
    }

    public List<Long> findInstructorUserIds(Collection<String> roleCodes) {
        try {
            String uri = UriComponentsBuilder.fromPath("/api/internal/managed-trainees/instructor-ids")
                    .queryParam("roleCodes", roleCodes)
                    .toUriString();
            List<Long> ids = restClient.get()
                    .uri(uri)
                    .header("X-Internal-Token", internalToken)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
            return ids == null ? List.of() : ids;
        } catch (Exception ex) {
            log.warn("Unable to load instructor user IDs via course-service: {}", ex.getMessage());
            return List.of();
        }
    }

    public List<TeachingClassResponse> findTeachingClasses(Long userId, Collection<String> roleCodes, Collection<ClassStatus> classStatuses) {
        try {
            String uri = UriComponentsBuilder.fromPath("/api/internal/managed-trainees/teaching-classes")
                    .queryParam("userId", userId)
                    .queryParam("roleCodes", roleCodes)
                    .queryParam("classStatuses", classStatuses)
                    .toUriString();
            List<TeachingClassResponse> list = restClient.get()
                    .uri(uri)
                    .header("X-Internal-Token", internalToken)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
            return list == null ? List.of() : list;
        } catch (Exception ex) {
            log.warn("Unable to load teaching classes via course-service: {}", ex.getMessage());
            return List.of();
        }
    }

    public Page<ManagedTraineeResponse> findClassTrainees(Long classId, Collection<EnrollmentStatus> statuses, String search, Pageable pageable) {
        List<ManagedTraineeResponse> all = findAllClassTrainees(classId, statuses, search);
        if (pageable == null || pageable.isUnpaged()) {
            return new PageImpl<>(all);
        }
        int start = (int) pageable.getOffset();
        int end = Math.min(start + pageable.getPageSize(), all.size());
        List<ManagedTraineeResponse> slice = start >= all.size() ? List.of() : all.subList(start, end);
        return new PageImpl<>(slice, pageable, all.size());
    }

    public List<ManagedTraineeResponse> findAllClassTrainees(Long classId, Collection<EnrollmentStatus> statuses, String search) {
        try {
            UriComponentsBuilder builder = UriComponentsBuilder.fromPath("/api/internal/managed-trainees/classes/{classId}/trainees")
                    .queryParam("statuses", statuses);
            if (search != null && !search.isBlank()) {
                builder.queryParam("search", search);
            }
            List<ManagedTraineeResponse> list = restClient.get()
                    .uri(builder.buildAndExpand(classId).toUriString())
                    .header("X-Internal-Token", internalToken)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});
            return list == null ? List.of() : list;
        } catch (Exception ex) {
            log.warn("Unable to load class trainees via course-service: {}", ex.getMessage());
            return List.of();
        }
    }

    public Long countClassesByDepartmentId(Long departmentId) {
        try {
            Long count = restClient.get()
                    .uri("/api/internal/managed-trainees/departments/{departmentId}/class-count", departmentId)
                    .header("X-Internal-Token", internalToken)
                    .retrieve()
                    .body(Long.class);
            return count == null ? 0L : count;
        } catch (Exception ex) {
            log.warn("Unable to load department class count via course-service: {}", ex.getMessage());
            return 0L;
        }
    }

    public TraineeEngagementSummary findTraineeEngagement(Long traineeId) {
        try {
            TraineeEngagementSummary summary = restClient.get()
                    .uri("/api/internal/managed-trainees/trainees/{traineeId}/engagement", traineeId)
                    .header("X-Internal-Token", internalToken)
                    .retrieve()
                    .body(TraineeEngagementSummary.class);
            return summary == null ? TraineeEngagementSummary.empty() : summary;
        } catch (Exception ex) {
            log.warn("Unable to load trainee engagement via course-service: {}", ex.getMessage());
            return TraineeEngagementSummary.empty();
        }
    }

    public record TargetSkillInfo(String code, String name) {}

    public record TraineeEngagementSummary(
            int activeEnrollmentCount,
            int attendanceRecordCount,
            double attendanceRate,
            List<TargetSkillInfo> targetSkills
    ) {
        public static TraineeEngagementSummary empty() {
            return new TraineeEngagementSummary(0, 0, 0.0, List.of());
        }
    }
}
