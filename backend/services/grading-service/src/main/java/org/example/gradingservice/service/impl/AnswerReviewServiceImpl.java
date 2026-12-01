package org.example.gradingservice.service.impl;

import lombok.RequiredArgsConstructor;
import org.example.gradingservice.domain.AnswerReview;
import org.example.gradingservice.domain.AnswerReviewCriterion;
import org.example.gradingservice.dto.AnswerReviewResponse;
import org.example.gradingservice.dto.ReviewCriterionRequest;
import org.example.gradingservice.dto.ReviewSubmissionContext;
import org.example.gradingservice.dto.SubmitAnswerReviewRequest;
import org.example.gradingservice.exception.ReviewConflictException;
import org.example.gradingservice.helper.AnswerReviewValidator;
import org.example.gradingservice.mapper.AnswerReviewMapper;
import org.example.gradingservice.repository.AnswerReviewRepository;
import org.example.gradingservice.service.AnswerReviewService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
@RequiredArgsConstructor
public class AnswerReviewServiceImpl implements AnswerReviewService {

    private final ReviewChangeRecorder changes;
    private final AnswerReviewRepository reviewRepository;
    private final AnswerReviewValidator answerReviewValidator;
    private final AnswerReviewMapper answerReviewMapper;

    @Override
    @Transactional
    public AnswerReviewResponse submit(SubmitAnswerReviewRequest request, ReviewSubmissionContext context) {

        answerReviewValidator.validateRequest(request);
        answerReviewValidator.validateContext(request, context, false);

        // Từ chối tiêu chí trùng ngay cả khi request được gửi lại.
        answerReviewValidator.validateDuplicateCriteria(request);

        Optional<AnswerReview> existing = reviewRepository.findByTenantIdAndReviewerIdAndRequestId(context.getTenantId(), context.getReviewerId(), request.getRequestId());

        if (existing.isPresent()) {
            AnswerReview previous = existing.get();

            if (!Objects.equals(previous.getAssignmentId(), context.getAssignmentId())
                    || !answerReviewValidator.sameRequest(previous, request)) {
                throw new ReviewConflictException("Request ID was already used with different content");
            }

            // Retry cùng nội dung: trả bản đã lưu, không tạo Review mới.
            return answerReviewMapper.toResponse(previous);
        }

        // Retry đã lưu được phép trả lại sau deadline; lượt gửi mới vẫn kiểm tra thời gian.
        answerReviewValidator.validateContext(request, context);

        Map<UUID, ReviewSubmissionContext.CriterionSnapshot> snapshot = answerReviewValidator.validateSnapshot(context);

        answerReviewValidator.validateSelectedCriteria(request, snapshot);

        AnswerReview review = new AnswerReview();
        review.setAssignmentId(context.getAssignmentId());
        review.setTenantId(context.getTenantId());
        review.setAnswerId(context.getAnswerId());
        review.setReviewerId(context.getReviewerId());
        review.setRevieweeId(context.getOwnerId());
        review.setType(request.getType());
        review.setRequestId(request.getRequestId());
        review.setRubricVersionId(context.getRubricVersionId());
        review.setRubricSnapshotId(context.getRubricSnapshotId());
        review.setSubmittedAt(Instant.now());

        // Actor do context nội bộ cung cấp.
        review.setCreatedBy(context.getReviewerId());
        review.setUpdatedBy(context.getReviewerId());

        for (ReviewCriterionRequest item : request.getCriteria()) {
            ReviewSubmissionContext.CriterionSnapshot source = snapshot.get(item.getCriterionId());

            AnswerReviewCriterion criterion = new AnswerReviewCriterion();
            criterion.setTenantId(context.getTenantId());
            criterion.setCriterionId(source.getCriterionId());

            // Tên, mô tả và thứ tự lấy từ snapshot, không từ frontend.
            criterion.setCriterionName(source.getName());
            criterion.setCriterionDescription(source.getDescription());
            criterion.setDisplayOrder(source.getDisplayOrder());
            criterion.setComment(item.getComment());
            criterion.setMaxScore(source.getMaxScore());
            criterion.setScore(item.getScore());
            criterion.setCreatedBy(context.getReviewerId());
            criterion.setUpdatedBy(context.getReviewerId());

            review.addCriterion(criterion);
        }

        // Cascade PERSIST lưu các tiêu chí trong cùng transaction.
        AnswerReview saved = reviewRepository.save(review);

        AnswerReviewResponse response = answerReviewMapper.toResponse(saved);
        Map<String, Object> eventPayload = new LinkedHashMap<>();
        eventPayload.put("reviewId", saved.getId());
        if (context.getAssignmentId() != null) eventPayload.put("assignmentId", context.getAssignmentId());
        eventPayload.put("answerId", context.getAnswerId());
        eventPayload.put("type", request.getType());
        changes.record(context.getTenantId(), saved.getId(), context.getReviewerId(), "ANSWER_REVIEW_SUBMITTED", null,
                response, eventPayload);
        return response;
    }

}