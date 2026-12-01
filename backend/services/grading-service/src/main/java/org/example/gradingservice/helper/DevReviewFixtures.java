package org.example.gradingservice.helper;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.AllArgsConstructor;
import lombok.Getter;
import org.example.gradingservice.dto.ReviewActor;
import org.example.gradingservice.dto.ReviewAnswerContent;
import org.example.gradingservice.dto.ReviewEligibilityContext;
import org.example.gradingservice.dto.ReviewSubmittedWork;
import org.example.gradingservice.enums.ReviewAnswerType;
import org.example.gradingservice.enums.ReviewType;
import org.example.gradingservice.exception.ResourceNotFoundException;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

// Dữ liệu demo trong bộ nhớ; không tạo bảng User hay phụ thuộc User service.
@Component
@Profile("dev")
@org.springframework.boot.autoconfigure.condition.ConditionalOnExpression("${app.review.dev-seed.enabled:false} and !${app.review.auth.enabled:false}")
public class DevReviewFixtures {
    public static final Long TENANT = 1L;
    public static final Long OTHER_TENANT = 2L;
    public static final UUID ALICE = UUID.fromString("20000000-0000-0000-0000-000000000001");
    public static final UUID BOB = UUID.fromString("20000000-0000-0000-0000-000000000002");
    public static final UUID CHARLIE = UUID.fromString("20000000-0000-0000-0000-000000000003");
    public static final UUID OTHER_USER = UUID.fromString("20000000-0000-0000-0000-000000000004");
    public static final UUID ALICE_ANSWER = UUID.fromString("30000000-0000-0000-0000-000000000001");
    public static final UUID BOB_ANSWER = UUID.fromString("30000000-0000-0000-0000-000000000002");
    public static final UUID OTHER_ANSWER = UUID.fromString("30000000-0000-0000-0000-000000000003");

    public static final UUID ASSESSMENT = UUID.fromString("40000000-0000-0000-0000-000000000001");
    public static final UUID ALICE_SUBMISSION = UUID.fromString("50000000-0000-0000-0000-000000000001");
    public static final UUID BOB_SUBMISSION = UUID.fromString("50000000-0000-0000-0000-000000000002");
    public static final UUID ALICE_ANSWER_TWO = UUID.fromString("30000000-0000-0000-0000-000000000011");
    public static final UUID ALICE_ANSWER_THREE = UUID.fromString("30000000-0000-0000-0000-000000000012");
    public static final UUID BOB_ANSWER_TWO = UUID.fromString("30000000-0000-0000-0000-000000000021");
    public static final UUID BOB_ANSWER_THREE = UUID.fromString("30000000-0000-0000-0000-000000000022");

    private final Map<UUID, DemoUser> users = Map.of(
            ALICE, new DemoUser(ALICE, TENANT, "Alice"),
            BOB, new DemoUser(BOB, TENANT, "Bob"),
            CHARLIE, new DemoUser(CHARLIE, TENANT, "Charlie"),
            OTHER_USER, new DemoUser(OTHER_USER, OTHER_TENANT, "Other tenant learner"));
    private final Map<UUID, ReviewAnswerContent> answers = Map.of(
            ALICE_ANSWER, new ReviewAnswerContent(TENANT, ALICE_ANSWER, ALICE, ReviewAnswerType.ESSAY,
                    "Giải thích tính đóng gói và tính đa hình trong OOP.",
                    "Đóng gói bảo vệ trạng thái của đối tượng. Đa hình cho phép cùng một lời gọi có hành vi khác nhau.", null),
            BOB_ANSWER, new ReviewAnswerContent(TENANT, BOB_ANSWER, BOB, ReviewAnswerType.CODING,
                    "Viết hàm Java tính tổng các phần tử của mảng số nguyên.",
                    "int sum(int[] values) { int total = 0; for (int value : values) { total += value; } return total; }", "java"),
            ALICE_ANSWER_TWO, new ReviewAnswerContent(TENANT, ALICE_ANSWER_TWO, ALICE, ReviewAnswerType.ESSAY,
                    "Giải thích tính kế thừa trong Java.", "Lớp con kế thừa và mở rộng hành vi của lớp cha.", null),
            ALICE_ANSWER_THREE, new ReviewAnswerContent(TENANT, ALICE_ANSWER_THREE, ALICE, ReviewAnswerType.CODING,
                    "Viết hàm Java tính tổng các phần tử của mảng số nguyên.", "int sum(int[] values) { return java.util.Arrays.stream(values).sum(); }", "java"),
            BOB_ANSWER_TWO, new ReviewAnswerContent(TENANT, BOB_ANSWER_TWO, BOB, ReviewAnswerType.ESSAY,
                    "Giải thích tính đóng gói và tính đa hình trong OOP.", "Đóng gói kiểm soát trạng thái; đa hình thay đổi hành vi theo đối tượng.", null),
            BOB_ANSWER_THREE, new ReviewAnswerContent(TENANT, BOB_ANSWER_THREE, BOB, ReviewAnswerType.ESSAY,
                    "Giải thích tính kế thừa trong Java.", "Kế thừa cho phép lớp Student mở rộng lớp Person.", null),
            OTHER_ANSWER, new ReviewAnswerContent(OTHER_TENANT, OTHER_ANSWER, OTHER_USER, ReviewAnswerType.ESSAY,
                    "Giải thích interface trong Java.", "Interface định nghĩa hợp đồng hành vi.", null));

    public boolean isEligible(ReviewEligibilityContext context) {
        if (context == null || context.getTenantId() == null || context.getReviewerId() == null || context.getOwnerId() == null || context.getType() == null) return false;
        DemoUser reviewer = users.get(context.getReviewerId());
        DemoUser owner = users.get(context.getOwnerId());
        if (reviewer == null || owner == null || !context.getTenantId().equals(reviewer.getTenantId())
                || !context.getTenantId().equals(owner.getTenantId())) return false;
        boolean own = context.getReviewerId().equals(context.getOwnerId());
        if ((context.getType() == ReviewType.SELF) != own) return false;
        if (context.getAssessmentId() != null || context.getSubmissionId() != null) {
            // Demo: participant list riêng của assessment; Charlie không được cấu hình tham gia.
            if (!TENANT.equals(context.getTenantId()) || !ASSESSMENT.equals(context.getAssessmentId())
                    || !List.of(ALICE, BOB).contains(context.getReviewerId())) return false;
            return getSubmittedWorks(context.getTenantId(), context.getAssessmentId()).stream().anyMatch(work ->
                    work.getSubmissionId().equals(context.getSubmissionId()) && work.getOwnerId().equals(context.getOwnerId())
                    && (context.getAnswerId() == null || work.getAnswers().stream().anyMatch(answer -> answer.getAnswerId().equals(context.getAnswerId()))));
        }
        // Chỉ dành cho bộ legacy demo xác định được Answer; production phải dùng adapter thật.
        if (context.getAnswerId() == null) return false;
        ReviewAnswerContent answer = answers.get(context.getAnswerId());
        if (answer == null || !context.getTenantId().equals(answer.getTenantId()) || !context.getOwnerId().equals(answer.getOwnerId())) return false;
        return TENANT.equals(context.getTenantId()) ? List.of(ALICE, BOB).contains(context.getReviewerId())
                : OTHER_TENANT.equals(context.getTenantId()) && OTHER_USER.equals(context.getReviewerId());
    }

    public ReviewActor currentReviewer() {
        if (!(RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes)) {
            throw new AccessDeniedException("Development reviewer requires an HTTP request");
        }
        String header = attributes.getRequest().getHeader("X-Dev-User");
        UUID userId = ALICE;
        if (header != null) {
            try {
                userId = UUID.fromString(header);
            } catch (IllegalArgumentException exception) {
                throw new AccessDeniedException("Unknown development user");
            }
        }
        DemoUser user = users.get(userId);
        if (user == null) throw new AccessDeniedException("Unknown development user");
        return new ReviewActor(user.getTenantId(), user.getId());
    }

    public void validateReviewer(Long tenantId, UUID reviewerId) {
        DemoUser user = users.get(reviewerId);
        if (user == null || !user.getTenantId().equals(tenantId)) {
            throw new ResourceNotFoundException("Reviewer not found in this tenant");
        }
    }

    public ReviewAnswerContent load(Long tenantId, UUID answerId) {
        ReviewAnswerContent content = answers.get(answerId);
        if (content == null || !content.getTenantId().equals(tenantId)) {
            throw new ResourceNotFoundException("Answer not found");
        }
        return content;
    }

    public List<ReviewSubmittedWork> getSubmittedWorks(Long tenantId, UUID assessmentId) {
        if (!TENANT.equals(tenantId) || !ASSESSMENT.equals(assessmentId)) return List.of();
        return List.of(
                new ReviewSubmittedWork(TENANT, ASSESSMENT, "Bài tập Java OOP", ALICE_SUBMISSION, ALICE,
                        List.of(load(TENANT, ALICE_ANSWER), load(TENANT, ALICE_ANSWER_TWO), load(TENANT, ALICE_ANSWER_THREE))),
                new ReviewSubmittedWork(TENANT, ASSESSMENT, "Bài tập Java OOP", BOB_SUBMISSION, BOB,
                        List.of(load(TENANT, BOB_ANSWER_TWO), load(TENANT, BOB_ANSWER_THREE), load(TENANT, BOB_ANSWER))));
    }

    public List<ReviewAnswerContent> getAnswers() {
        return List.copyOf(answers.values());
    }

    @Getter
    @AllArgsConstructor
    private static class DemoUser {
        private final UUID id;
        private final Long tenantId;
        private final String displayName;
    }
}
