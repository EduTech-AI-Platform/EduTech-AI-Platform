package org.example.gradingservice.service.impl;

import lombok.RequiredArgsConstructor;
import org.example.gradingservice.config.AssessmentRubricProperties;
import org.example.gradingservice.domain.ReviewAssignment;
import org.example.gradingservice.dto.ReviewAnswerContent;
import org.example.gradingservice.enums.ReviewType;
import org.example.gradingservice.helper.DevReviewFixtures;
import org.example.gradingservice.repository.ReviewAssignmentRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

@Component
@Profile("dev")
@org.springframework.boot.autoconfigure.condition.ConditionalOnExpression("!${app.review.auth.enabled:false}")
// Legacy seed chỉ bật riêng cho test/các demo cũ; API tự động không tạo SELF.
@ConditionalOnProperty(name = {"app.review.dev-seed.enabled", "app.review.dev-assignment-seed.enabled"}, havingValue = "true")
@RequiredArgsConstructor
public class DevReviewDataSeeder implements CommandLineRunner {
    private final DevReviewFixtures fixtures;
    private final ReviewAssignmentRepository repository;
    private final AssessmentRubricProperties assessment;
    private final ReviewSnapshotImportService imports;

    @Override
    @Transactional
    public void run(String... args) {
        for (ReviewAnswerContent answer : fixtures.getAnswers().stream().filter(item ->
                item.getAnswerId().equals(DevReviewFixtures.ALICE_ANSWER)
                        || item.getAnswerId().equals(DevReviewFixtures.BOB_ANSWER)
                        || item.getAnswerId().equals(DevReviewFixtures.OTHER_ANSWER)).toList()) {
            seed(answer.getOwnerId(), answer, ReviewType.SELF);
            if (answer.getTenantId().equals(DevReviewFixtures.TENANT)) {
                UUID peer = answer.getOwnerId().equals(DevReviewFixtures.ALICE)
                        ? DevReviewFixtures.BOB : DevReviewFixtures.ALICE;
                seed(peer, answer, ReviewType.PEER);
            }
        }
    }

    private void seedSnapshot(ReviewAssignment assignment) {
        AssessmentRubricProperties.Selection selection =
                assessment.getSelections().get(assignment.getTenantId().toString());
        if (selection == null) return; // Chưa chọn rubric: không bịa tiêu chí thay thế, form trả 503.
        imports.capture(assignment, selection.getRubricId(), selection.getVersionNumber());
    }

    private void seed(UUID reviewerId, ReviewAnswerContent answer, ReviewType type) {
        // Khởi động lại không thêm lại phân công đã seed.
        if (repository.existsByTenantIdAndReviewerIdAndAnswerIdAndType(
                answer.getTenantId(), reviewerId, answer.getAnswerId(), type)) {
            // Bổ sung snapshot cho dữ liệu demo từ phiên bản trước, không sửa snapshot đã có.
            repository.findByTenantIdAndReviewerIdAndAnswerIdAndTypeAndIsActiveTrue(
                    answer.getTenantId(), reviewerId, answer.getAnswerId(), type).forEach(this::seedSnapshot);
            return;
        }
        ReviewAssignment assignment = new ReviewAssignment();
        assignment.setTenantId(answer.getTenantId());
        assignment.setReviewerId(reviewerId);
        assignment.setOwnerId(answer.getOwnerId());
        assignment.setAnswerId(answer.getAnswerId());
        assignment.setType(type);
        assignment.setAnswerType(answer.getAnswerType());
        assignment.setQuestionTitle(answer.getQuestionContent());
        assignment.setAssignedAt(Instant.now());
        assignment.setDueAt(Instant.now().plus(7, ChronoUnit.DAYS));
        assignment.setCreatedBy(reviewerId);
        assignment.setUpdatedBy(reviewerId);
        seedSnapshot(repository.save(assignment));
    }
}
