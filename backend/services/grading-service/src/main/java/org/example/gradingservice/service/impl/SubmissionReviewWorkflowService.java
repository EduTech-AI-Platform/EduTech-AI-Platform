package org.example.gradingservice.service.impl;

import java.util.*;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.base.crud.validation.ValidationContext;
import org.example.gradingservice.domain.*;
import org.example.gradingservice.dto.*;
import org.example.gradingservice.enums.ReviewType;
import org.example.gradingservice.enums.ReviewPermission;
import org.example.gradingservice.helper.ReviewPermissionGuard;
import org.example.gradingservice.exception.*;
import org.example.gradingservice.helper.AnswerReviewValidator;
import org.example.gradingservice.helper.ReviewEligibilityGuard;
import org.example.gradingservice.helper.ReviewQueryValidator;
import org.example.gradingservice.helper.ReviewProgressReader;
import org.example.gradingservice.helper.ReviewBatchValidator;
import org.example.gradingservice.service.ReviewInstructorProvider;
import org.example.gradingservice.helper.SubmissionPeerReviewPlanner;
import org.example.gradingservice.mapper.AnswerReviewMapper;
import org.example.gradingservice.mapper.ReviewQueryMapper;
import org.example.gradingservice.mapper.SubmissionReviewMapper;
import org.example.gradingservice.repository.*;
import org.example.gradingservice.service.ReviewActorProvider;
import org.example.gradingservice.service.ReviewQueryService;
import org.example.gradingservice.service.ReviewResultReleaseProvider;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class SubmissionReviewWorkflowService {
    private final ReviewRoundRepository rounds;
    private final ReviewApprovalService approvals;
    private final ReviewAiDraftStore aiDrafts;
    private final ReviewInstructorProvider instructors;
    private final ReviewBatchValidator batches;
    private final ReviewRubricSnapshotRepository snapshots;
    private final ReviewPermissionGuard permissions;
    private final ReviewChangeRecorder changes;
    private final ReviewProgressReader progress;
    private final ReviewEligibilityGuard eligibility;
    private final ReviewResultReleaseProvider releasePolicy;
    private final SubmissionReviewAssignmentRepository submissions;
    private final ReviewAssignmentRepository children;
    private final AnswerReviewRepository reviews;
    private final ReviewActorProvider actors;
    private final ReviewQueryValidator queryValidator;
    private final AnswerReviewValidator reviewValidator;
    private final AssignedReviewWorkflowService answerWorkflow;
    private final ReviewQueryService legacyQueries;
    private final SubmissionReviewMapper mapper;
    private final ReviewQueryMapper legacyMapper;
    private final AnswerReviewMapper reviewMapper;

    @Transactional(readOnly = true)
    public AssignedReviewPageResponse list(ReviewType type, int page, int size) {
        queryValidator.validatePage(page, size);
        ReviewActor actor = actor(ReviewPermission.READ);
        Sort sort = Sort.by("assignedAt").descending().and(Sort.by("id"));
        PageRequest probe = PageRequest.of(0, 1, sort);
        long newCount = groupPage(actor, type, probe).getTotalElements();
        long oldCount = children.findLegacyAssigned(actor.getTenantId(), actor.getReviewerId(), type, probe).getTotalElements();
        long total = newCount + oldCount;
        long offset = (long) page * size;
        int pages = (int) Math.min(Integer.MAX_VALUE, (total + size - 1) / size);
        if (offset >= total) return new AssignedReviewPageResponse(List.of(), page, size, total, pages);
        // Trộn hai nguồn theo cùng thứ tự để giữ phân trang và hiển thị được lịch sử chưa có submissionId.
        long prefixSize = Math.min(total, offset + size);
        if (prefixSize > Integer.MAX_VALUE) throw new BadRequestException("Requested page is too large");
        PageRequest prefix = PageRequest.of(0, (int) prefixSize, sort);
        List<AssignedReviewResponse> combined = new ArrayList<>();
        Map<UUID, SubmissionReviewAssignment> parentItems = new HashMap<>();
        Map<UUID, ReviewAssignment> legacyItems = new HashMap<>();
        groupPage(actor, type, prefix).getContent().forEach(parent -> {
            AssignedReviewResponse item = mapper.toAssigned(parent);
            parentItems.put(parent.getId(), parent);
            combined.add(item);
        });
        children.findLegacyAssigned(actor.getTenantId(), actor.getReviewerId(), type, prefix)
                .getContent().forEach(legacy -> {
                    AssignedReviewResponse item = legacyMapper.toAssignedReview(legacy);
                    legacyItems.put(legacy.getId(), legacy);
                    combined.add(item);
                });
        combined.sort(Comparator.comparing(AssignedReviewResponse::getAssignedAt).reversed()
                .thenComparing(item -> item.getAssignmentId().toString()));
        List<AssignedReviewResponse> content = combined.stream().skip(offset).limit(size).toList();
        // Only query progress for the returned page, not the entire pagination prefix.
        content.forEach(item -> item.setProgress(parentItems.containsKey(item.getAssignmentId())
                ? progress.read(parentItems.get(item.getAssignmentId()))
                : progress.read(legacyItems.get(item.getAssignmentId()))));
        return new AssignedReviewPageResponse(content, page, size, total, pages);
    }

    @Transactional(readOnly = true)
    public SubmissionReviewFormResponse form(UUID id) {
        ReviewActor actor = actor(ReviewPermission.READ);
        Optional<SubmissionReviewAssignment> parent = find(id, actor, false);
        if (parent.isEmpty()) {
            ReviewAssignment old = legacyAssignment(id, actor);
            ReviewRubricResponse rubric = answerWorkflow.getRubric(old.getId());
            ReviewRubricResponse readOnly = new ReviewRubricResponse(id, rubric.getAnswerId(), rubric.getType(),
                    rubric.getRubricVersionId(), rubric.getRubricSnapshotId(), false, rubric.getCriteria());
            SubmissionReviewFormResponse result = mapper.legacy(legacyQueries.getSubmission(old.getId()), readOnly);
            result.setDueAt(old.getDueAt());
            result.setProgress(progress.read(old));
            return result;
        }
        SubmissionReviewAssignment assignment = parent.get();
        return loadForm(assignment, false);
    }

    private SubmissionReviewFormResponse loadForm(SubmissionReviewAssignment assignment, boolean teacher) {
        Map<UUID, ReviewRubricResponse> rubrics = new HashMap<>();
        for (ReviewAssignment child : scopedChildren(assignment)) {
            ReviewRubricResponse rubric = Boolean.TRUE.equals(assignment.getIsActive()) && !teacher
                    ? answerWorkflow.getRubric(child.getId()) : mapper.historicalRubric(child, snapshots.findByAssignment_IdAndTenantId(child.getId(), assignment.getTenantId()).orElseThrow(this::invalid));
            rubrics.put(child.getAnswerId(), new ReviewRubricResponse(assignment.getId(),
                    mapper.publicAnswerId(assignment, child.getAnswerId()), rubric.getType(), rubric.getRubricVersionId(),
                    rubric.getRubricSnapshotId(), rubric.isCanSubmit() && reviews.findFirstByTenantIdAndAssignmentId(
                            assignment.getTenantId(), child.getId()).isEmpty(), rubric.getCriteria()));
        }
        SubmissionReviewFormResponse result = mapper.toForm(assignment, rubrics);
        result.setProgress(progress.read(assignment));
        result.setDueAt(assignment.getDueAt());
        result.setVersionNumber(assignment.getVersionNumber());
        Map<UUID, UUID> requestIds = new HashMap<>();
        for (ReviewAssignment child : scopedChildren(assignment)) {
            reviews.findFirstByTenantIdAndAssignmentId(assignment.getTenantId(), child.getId()).ifPresent(review ->
                    requestIds.put(mapper.publicAnswerId(assignment, child.getAnswerId()), review.getRequestId()));
        }
        result.setReviewRequestIds(requestIds);
        ReviewApprovalResponse decision = approvals.response(assignment,result.getProgress().getStatus());
        result.setApproval(new ReviewApprovalResponse(decision.getStatus(), decision.getApprovedAt(), decision.getReason(),
                decision.getEffectiveResults().stream().map(item -> mapper.toReviewerResult(assignment,item)).toList()));
        return result;
    }

    @Transactional
    public List<AnswerReviewResponse> submitAll(UUID id, SubmitSubmissionReviewRequest request) {
        ReviewActor actor = actor(ReviewPermission.SUBMIT);
        SubmissionReviewAssignment assignment = find(id, actor, true)
                .orElseThrow(() -> new ResourceNotFoundException("Submission assignment not found"));
        if (assignment.getType() != ReviewType.INSTRUCTOR && request != null && request.getAiDraftId() != null)
            throw new AccessDeniedException("Student reviews must be scored manually");
        aiDrafts.requireOwned(request == null ? null : request.getAiDraftId(),actor,id);
        List<ReviewAssignment> assigned = scopedChildren(assignment);
        ReviewProgress before = progress.read(assignment);
        if ("SUBMITTED".equals(before.getStatus()) && !Objects.equals(assignment.getAiDraftId(),request == null ? null : request.getAiDraftId()))
            throw new ReviewConflictException("Submitted review AI provenance cannot be changed");
        List<SubmitAnswerReviewRequest> normalized = new ArrayList<>();
        Set<UUID> ids = new HashSet<>();
        Set<UUID> requestIds = new HashSet<>();
        ValidationContext errors = new ValidationContext();
        if (request == null || request.getAnswers() == null || request.getAnswers().isEmpty()) errors.add("answers", "All reviewable answers are required");
        else {
            for (SubmitAnswerReviewRequest answer : request.getAnswers()) {
                reviewValidator.validateRequest(answer);
                SubmitAnswerReviewRequest item = mapper.toInternalRequest(assignment, answer);
                normalized.add(item);
                if (!ids.add(item.getAnswerId())) errors.add("answers", "Duplicate answer ID");
                if (!requestIds.add(answer.getRequestId())) errors.add("answers", "Each answer must have a distinct request ID");
            }
            Set<UUID> expected = new HashSet<>();
            assigned.forEach(item -> expected.add(item.getAnswerId()));
            if (!ids.equals(expected)) errors.add("answers", "Score exactly all essay/coding answers assigned in this submitted work");
        }
        errors.throwIfErrors();
        List<AnswerReviewResponse> result = new ArrayList<>();
        for (ReviewAssignment child : assigned) {
            SubmitAnswerReviewRequest answer = normalized.stream().filter(item -> item.getAnswerId().equals(child.getAnswerId())).findFirst().orElseThrow();
            result.add(mapper.toReviewerResult(assignment, submitChild(child, answer)));
        }
        if (!"SUBMITTED".equals(before.getStatus())) {
            assignment.setAiDraftId(request.getAiDraftId());
            if (assignment.getType() == ReviewType.INSTRUCTOR) {
                approvals.approve(assignment,actor.getReviewerId(),"Instructor direct grading",internalResults(assignment),request.getAiDraftId(),null);
            } else {
                ReviewInstructor instructor = instructors.responsibleInstructor(actor.getTenantId(),assignment.getAssessmentId());
                if (instructor.getUserId() == null || instructor.getEmail() == null || instructor.getEmail().isBlank())
                    throw new ReviewIntegrationUnavailableException("Responsible instructor notification contact is missing");
                changes.record(actor.getTenantId(),id,actor.getReviewerId(),"REVIEW_CHECK_REQUESTED",null,
                        Map.of("status","PENDING"),Map.of("assignmentId",id,"assessmentId",assignment.getAssessmentId(),
                                "instructorId",instructor.getUserId(),"recipient",instructor.getEmail(),"assessmentTitle",assignment.getAssessmentTitle()));
            }
            changes.record(actor.getTenantId(), id, actor.getReviewerId(), "SUBMISSION_REVIEW_SUBMITTED", before,
                    progress.read(assignment), Map.of("assignmentId", id, "assessmentId", assignment.getAssessmentId(),
                            "type", assignment.getType(), "status", "SUBMITTED"));
        }
        return result;
    }

    @Transactional(readOnly = true)
    public List<AnswerReviewResponse> results(UUID id) {
        ReviewActor actor = actor(ReviewPermission.READ);
        SubmissionReviewAssignment assignment = find(id, actor, false)
                .orElseThrow(() -> new ResourceNotFoundException("Submission assignment not found"));
        List<AnswerReviewResponse> result = new ArrayList<>();
        for (ReviewAssignment child : scopedChildren(assignment)) {
            reviews.findFirstByTenantIdAndAssignmentId(assignment.getTenantId(), child.getId())
                    .map(reviewMapper::toResponse).map(review -> mapper.toReviewerResult(assignment, review)).ifPresent(result::add);
        }
        return result;
    }

    @Transactional(readOnly = true)
    public List<ReceivedSubmissionReviewResponse> received(UUID submissionId) {
        ReviewActor viewer = actor(ReviewPermission.READ_RECEIVED);
        List<SubmissionReviewAssignment> assigned = submissions.findByTenantIdAndOwnerIdAndSubmissionIdAndIsActiveTrueOrderByAssignedAtAscIdAsc(
                viewer.getTenantId(), viewer.getReviewerId(), submissionId);
        if (assigned.isEmpty()) throw new ResourceNotFoundException("Submitted work reviews not found");
        List<ReceivedSubmissionReviewResponse> result = new ArrayList<>();
        for (SubmissionReviewAssignment parent : assigned) {
            if (!releasePolicy.isReleased(parent.getTenantId(), parent.getAssessmentId(), parent.getSubmissionId())) {
                throw new AccessDeniedException("Review results have not been released");
            }
            List<ReviewAssignment> expected = scopedChildren(parent);
            if (!approvals.approved(parent)) continue;
            List<AnswerReviewResponse> scored = approvals.effective(parent);
            if (parent.isAnonymous()) scored.forEach(item -> item.setReviewerId(null));
            // Không phát hành một bộ chấm dở dang dù release policy đã mở.
            if (scored.size() == expected.size()) result.add(new ReceivedSubmissionReviewResponse(
                    parent.getType(), parent.isAnonymous(), parent.isAnonymous() ? null : parent.getReviewerId(), scored));
        }
        return result;
    }

    @Transactional(readOnly = true)
    public List<InstructorQueueItem> instructorQueue(int page, int size) {
        queryValidator.validatePage(page,size);
        ReviewActor actor = actor(ReviewPermission.MODERATE);
        Set<UUID> scope = new HashSet<>();
        for (UUID assessment : permissions.instructorAssessmentIds(actor)) {
            if (actor.getReviewerId().equals(instructors.responsibleInstructor(actor.getTenantId(),assessment).getUserId())) scope.add(assessment);
        }
        if (scope.isEmpty()) return List.of();
        return submissions.findByTenantIdAndAssessmentIdIn(actor.getTenantId(),scope,
                PageRequest.of(page,size,Sort.by("assignedAt","id"))).getContent().stream().map(parent -> {
            ReviewProgress state = progress.read(parent);
            String status = approvals.approved(parent) ? "APPROVED" : "SUBMITTED".equals(state.getStatus()) ? "PENDING" : "NOT_SUBMITTED";
            return new InstructorQueueItem(parent.getId(),parent.getAssessmentTitle(),parent.getType(),state,status);
        }).toList();
    }

    @Transactional(readOnly = true)
    public InstructorReviewResponse instructorForm(UUID id) {
        ReviewActor actor = actor(ReviewPermission.MODERATE);
        SubmissionReviewAssignment assignment = instructorAssignment(id,actor,false);
        return new InstructorReviewResponse(loadForm(assignment,true),
                internalResults(assignment).stream().map(item -> mapper.toReviewerResult(assignment,item)).toList(),
                assignment.getManagementVersion(),Boolean.TRUE.equals(assignment.getIsActive())
                    && assignment.getType() != ReviewType.INSTRUCTOR && "SUBMITTED".equals(progress.read(assignment).getStatus())
                    && !approvals.approved(assignment));
    }

    @Transactional
    public InstructorReviewResponse approve(UUID id, ApproveReviewRequest request) {
        ReviewActor actor = actor(ReviewPermission.MODERATE);
        SubmissionReviewAssignment assignment = instructorAssignment(id,actor,true);
        if (!Boolean.TRUE.equals(assignment.getIsActive()) || !"SUBMITTED".equals(progress.read(assignment).getStatus()))
            throw new ReviewConflictException("Only complete active reviews can be approved");
        if (assignment.getManagementVersion() != request.getExpectedVersion())
            throw new ReviewConflictException("Assignment changed; reload before approving");
        SubmissionReviewFormResponse form = loadForm(assignment,true);
        if (request.getReview().getAiDraftId() != null && !Objects.equals(request.getAiDraftId(),request.getReview().getAiDraftId()))
            throw new ReviewConflictException("AI proposal references do not match");
        aiDrafts.requireOwned(request.getAiDraftId(),actor,id);
        batches.validate(form,request.getReview());
        List<AnswerReviewResponse> original = internalResults(assignment);
        List<AnswerReviewResponse> corrected = new ArrayList<>();
        for (SubmitAnswerReviewRequest publicAnswer : request.getReview().getAnswers()) {
            SubmitAnswerReviewRequest answer = mapper.toInternalRequest(assignment,publicAnswer);
            AnswerReviewResponse result = original.stream().filter(item -> item.getAnswerId().equals(answer.getAnswerId())).findFirst().orElseThrow();
            for (AnswerReviewResponse.CriterionResponse criterion : result.getCriteria()) {
                ReviewCriterionRequest score = answer.getCriteria().stream().filter(item -> item.getCriterionId().equals(criterion.getCriterionId())).findFirst().orElseThrow();
                criterion.setScore(score.getScore()); criterion.setComment(score.getComment());
            }
            result.setTotalScore(result.getCriteria().stream().map(AnswerReviewResponse.CriterionResponse::getScore)
                    .reduce(java.math.BigDecimal.ZERO,java.math.BigDecimal::add));
            corrected.add(result);
        }
        approvals.approve(assignment,actor.getReviewerId(),request.getReason(),corrected,request.getAiDraftId(),internalResults(assignment));
        return instructorForm(id);
    }

    @Transactional
    public ReviewAiProposal saveAiProposal(UUID id,UUID requestId,String expectedHash,String model,
            SubmitSubmissionReviewRequest proposal,boolean instructor) {
        ReviewActor actor = actor(instructor ? ReviewPermission.MODERATE : ReviewPermission.SUBMIT);
        SubmissionReviewAssignment assignment = instructor ? instructorAssignment(id,actor,true)
                : find(id,actor,true).orElseThrow(() -> new ResourceNotFoundException("Assignment not found"));
        if (!instructor) {
            if (assignment.getType() != ReviewType.INSTRUCTOR) throw new AccessDeniedException("Students cannot generate AI reviews");
            permissions.require(actor,ReviewPermission.MODERATE,assignment.getAssessmentId());
        }
        SubmissionReviewFormResponse fresh = loadForm(assignment,instructor);
        if (instructor) {
            if (!Boolean.TRUE.equals(assignment.getIsActive()) || !"SUBMITTED".equals(fresh.getProgress().getStatus()) || approvals.approved(assignment))
                throw new ReviewConflictException("Review is no longer awaiting instructor approval");
        } else if (fresh.getAnswers().stream().filter(SubmissionReviewFormResponse.Answer::isReviewable)
                .anyMatch(answer -> !answer.getRubric().isCanSubmit()))
            throw new ReviewConflictException("Assignment is no longer open for AI assistance");
        if (!expectedHash.equals(aiDrafts.hash(fresh))) throw new ReviewConflictException("Review changed while AI was grading; reload");
        batches.validate(fresh,proposal);
        return aiDrafts.save(actor,id,requestId,expectedHash,model,proposal);
    }

    private List<AnswerReviewResponse> internalResults(SubmissionReviewAssignment assignment) {
        List<AnswerReviewResponse> result = new ArrayList<>();
        for (ReviewAssignment child : scopedChildren(assignment))
            reviews.findFirstByTenantIdAndAssignmentId(assignment.getTenantId(),child.getId()).map(reviewMapper::toResponse).ifPresent(result::add);
        return result;
    }

    private SubmissionReviewAssignment instructorAssignment(UUID id, ReviewActor actor, boolean lock) {
        if (lock) {
            UUID round = submissions.findRoundForManagement(id,actor.getTenantId()).orElseThrow(() -> new ResourceNotFoundException("Assignment not found"));
            if (!rounds.lockRound(round,actor.getTenantId()).orElseThrow(this::invalid).isActive())
                throw new ReviewConflictException("Cancelled reviews cannot be approved");
        }
        SubmissionReviewAssignment assignment = (lock ? submissions.lockForManagement(id,actor.getTenantId())
                : submissions.findByIdAndTenantId(id,actor.getTenantId())).orElseThrow(() -> new ResourceNotFoundException("Assignment not found"));
        permissions.require(actor,ReviewPermission.MODERATE,assignment.getAssessmentId());
        if (!actor.getReviewerId().equals(instructors.responsibleInstructor(actor.getTenantId(),assignment.getAssessmentId()).getUserId())
                || actor.getReviewerId().equals(assignment.getOwnerId()) || (actor.getReviewerId().equals(assignment.getReviewerId()) && assignment.getType() != ReviewType.INSTRUCTOR))
            throw new AccessDeniedException("Only the responsible independent instructor can approve this review");
        return assignment;
    }

    private AnswerReviewResponse submitChild(ReviewAssignment child, SubmitAnswerReviewRequest request) {
        Optional<AnswerReview> saved = reviews.findFirstByTenantIdAndAssignmentId(child.getTenantId(), child.getId());
        if (saved.isPresent() && !saved.get().getRequestId().equals(request.getRequestId())) {
            throw new ReviewConflictException("This answer review was already submitted and is read-only");
        }
        return answerWorkflow.submit(child.getId(), request);
    }

    private ReviewActor actor(ReviewPermission permission) {
        ReviewActor actor = actors.currentReviewer();
        queryValidator.validateActor(actor);
        permissions.require(actor, permission, null);
        return actor;
    }

    private Optional<SubmissionReviewAssignment> find(UUID id, ReviewActor actor, boolean lock) {
        if (lock) {
            // Scalar lookup avoids caching a stale parent before waiting for the round lock.
            UUID roundId = submissions.findAssignedRoundId(id, actor.getTenantId(), actor.getReviewerId()).orElse(null);
            if (roundId != null) {
                ReviewRound round = rounds.lockRound(roundId, actor.getTenantId()).orElseThrow(this::invalid);
                if (!round.isActive()) throw new ReviewConflictException("Assessment review request has been cancelled; results are read-only");
            }
        }
        Optional<SubmissionReviewAssignment> match = lock ? submissions.lockAssigned(id, actor.getTenantId(), actor.getReviewerId())
                : submissions.findByIdAndTenantIdAndReviewerId(id, actor.getTenantId(), actor.getReviewerId());
        match.ifPresent(eligibility::requireEligible);
        return match;
    }

    private ReviewAssignment legacyAssignment(UUID id, ReviewActor actor) {
        ReviewAssignment old = children.findByIdAndTenantIdAndReviewerIdAndIsActiveTrue(id, actor.getTenantId(), actor.getReviewerId())
                .orElseThrow(() -> new ResourceNotFoundException("Assigned review not found"));
        // Không cho đi tắt qua child URL để bỏ kiểm tra phân công cha.
        if (old.getSubmissionAssignmentId() != null) throw new ResourceNotFoundException("Use the submission assignment ID");
        return old;
    }

    private List<ReviewAssignment> scopedChildren(SubmissionReviewAssignment assignment) {
        Map<UUID, ReviewAssignment> available = new HashMap<>();
        for (ReviewAssignment child : children.findBySubmissionAssignmentIdAndTenantIdAndReviewerId(
                assignment.getId(), assignment.getTenantId(), assignment.getReviewerId())) {
            if (!assignment.getOwnerId().equals(child.getOwnerId()) || child.getType() != assignment.getType()
                    || !Objects.equals(child.getDueAt(), assignment.getDueAt()) || available.put(child.getAnswerId(), child) != null) throw invalid();
        }
        List<ReviewAssignment> result = new ArrayList<>();
        for (SubmissionReviewAnswer answer : assignment.getAnswers()) {
            if (!SubmissionPeerReviewPlanner.isReviewable(answer.getAnswerType())) continue;
            ReviewAssignment child = available.remove(answer.getAnswerId());
            if (child == null || child.getAnswerType() != answer.getAnswerType()) throw invalid();
            result.add(child);
        }
        if (!available.isEmpty() || result.isEmpty()) throw invalid();
        return result;
    }

    private ReviewIntegrationUnavailableException invalid() {
        return new ReviewIntegrationUnavailableException("Submitted work and its answer assignments are inconsistent");
    }

    private Page<SubmissionReviewAssignment> groupPage(ReviewActor actor, ReviewType type, PageRequest pageable) {
        return type == null ? submissions.findByTenantIdAndReviewerId(actor.getTenantId(), actor.getReviewerId(), pageable)
                : submissions.findByTenantIdAndReviewerIdAndType(actor.getTenantId(), actor.getReviewerId(), type, pageable);
    }
}
