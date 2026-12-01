package org.example.gradingservice.service.impl;

import java.time.Instant;
import java.util.*;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.domain.*;
import org.example.gradingservice.dto.*;
import org.example.gradingservice.enums.ReviewType;
import org.example.gradingservice.enums.ReviewPermission;
import org.example.gradingservice.helper.ReviewPermissionGuard;
import org.example.gradingservice.exception.*;
import org.example.gradingservice.helper.AutoReviewAssignmentValidator;
import org.example.gradingservice.helper.ReviewEligibilityGuard;
import org.example.gradingservice.helper.ReviewQueryValidator;
import org.example.gradingservice.helper.SubmissionPeerReviewPlanner;
import org.example.gradingservice.mapper.ReviewAssignmentMapper;
import org.example.gradingservice.mapper.SubmissionReviewMapper;
import org.example.gradingservice.repository.*;
import org.example.gradingservice.service.*;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AutoReviewAssignmentService {
    private final ReviewRoundRepository rounds;
    private final ReviewInstructorProvider instructors;
    private final ReviewPermissionGuard permissions;
    private final ReviewChangeRecorder changes;
    private final ReviewEligibilityGuard eligibility;
    private final ReviewAssignmentAccessProvider access;
    private final ReviewSubmittedWorkProvider source;
    private final ReviewAnswerProvider answers;
    private final SubmissionPeerReviewPlanner planner;
    private final ReviewQueryValidator actorValidator;
    private final AutoReviewAssignmentValidator validator;
    private final ReviewAllocationLockInitializer initializer;
    private final ReviewAllocationLockRepository locks;
    private final SubmissionReviewAssignmentRepository submissions;
    private final ReviewAssignmentRepository assignments;
    private final ReviewRubricSnapshotRepository snapshots;
    private final ReviewAssignmentService creator;
    private final ReviewAssignmentMapper answerMapper;
    private final SubmissionReviewMapper mapper;

    @Transactional
    public AutoReviewAssignmentResponse assign(AutoReviewAssignmentRequest request, ReviewType type) {
        validator.validate(request, type);
        ReviewActor actor = access.requireAutomaticAssigner();
        actorValidator.validateActor(actor);
        permissions.require(actor, ReviewPermission.ASSIGN, request.getAssessmentId());
        List<ReviewSubmittedWork> works = source.getSubmittedWorks(actor.getTenantId(), request.getAssessmentId());
        Map<UUID, UUID> plan;
        if (type == ReviewType.INSTRUCTOR) {
            planner.validateGroup(actor.getTenantId(), request.getAssessmentId(), works);
            if (works.isEmpty()) throw new ReviewConflictException("No eligible submitted works to grade");
            UUID instructor = instructors.responsibleInstructor(actor.getTenantId(), request.getAssessmentId()).getUserId();
            if (instructor == null) throw new ReviewIntegrationUnavailableException("Responsible instructor is missing");
            plan = new LinkedHashMap<>();
            for (ReviewSubmittedWork work : works) plan.put(work.getSubmissionId(), instructor);
        } else plan = type == ReviewType.SELF
                ? planner.planSelf(actor.getTenantId(), request.getAssessmentId(), works)
                : planner.plan(actor.getTenantId(), request.getAssessmentId(), works);
        try {
            initializer.ensureExists(actor.getTenantId());
        } catch (DataIntegrityViolationException concurrentInitialization) {
            if (!locks.existsById(actor.getTenantId())) throw concurrentInitialization;
        }
        locks.lockTenant(actor.getTenantId()).orElseThrow(() -> new ReviewConflictException("Allocation lock unavailable; retry"));
        if (submissions.existsByTenantIdAndAssessmentIdAndTypeAndRoundIdIsNull(actor.getTenantId(), request.getAssessmentId(), type))
            throw new ReviewConflictException("Historical allocations require an approved round mapping before allocating again");
        ReviewRound round = rounds.lockConfiguration(actor.getTenantId(), request.getAssessmentId(), type).orElse(null);
        if (round == null || !round.isActive()) {
            int nextNumber = round == null ? 1 : Math.addExact(round.getRoundNumber(), 1);
            long nextVersion = round == null ? 0 : Math.addExact(round.getManagementVersion(), 1);
            ReviewRound next = new ReviewRound();
            next.setId(UUID.randomUUID()); next.setTenantId(actor.getTenantId()); next.setAssessmentId(request.getAssessmentId());
            next.setRoundNumber(nextNumber); next.setManagementVersion(nextVersion);
            next.setType(type); next.setRubricId(request.getRubricId()); next.setVersionNumber(request.getVersionNumber());
            next.setAnonymous(request.getAnonymous()); next.setCreatedAt(Instant.now()); next.setCreatedBy(actor.getReviewerId());
            round = rounds.saveAndFlush(next);
        }
        UUID roundId = round.getId();
        if (!round.getAssessmentId().equals(request.getAssessmentId()) || round.getType() != type
                || !round.getRubricId().equals(request.getRubricId()) || !round.getVersionNumber().equals(request.getVersionNumber())
                || round.isAnonymous() != request.getAnonymous()) throw conflict();
        List<SubmissionAssignmentResponse> result = new ArrayList<>();
        int created = 0;
        int reused = 0;
        for (UUID submissionId : plan.keySet()) {
            ReviewSubmittedWork work = works.stream().filter(item -> item.getSubmissionId().equals(submissionId)).findFirst().orElseThrow();
            UUID reviewerId = plan.get(submissionId);
            Optional<SubmissionReviewAssignment> existing = submissions.findByRoundIdAndTenantIdAndSubmissionId(roundId, actor.getTenantId(), submissionId);
            if (existing.isPresent()) {
                SubmissionReviewAssignment assignment = existing.get();
                validateExisting(assignment, work, reviewerId, request);
                eligibility.requireEligible(assignment);
                result.add(mapper.toCreated(assignment, existingAnswers(assignment)));
                reused++;
                continue;
            }
            SubmissionReviewAssignment assignment = new SubmissionReviewAssignment();
            assignment.setRoundId(roundId);
            assignment.setTenantId(actor.getTenantId());
            assignment.setAssessmentId(work.getAssessmentId());
            assignment.setAssessmentTitle(work.getAssessmentTitle());
            assignment.setSubmissionId(submissionId);
            assignment.setOwnerId(work.getOwnerId());
            assignment.setReviewerId(reviewerId);
            assignment.setType(type);
            assignment.setAnonymous(request.getAnonymous());
            assignment.setRubricId(request.getRubricId());
            assignment.setVersionNumber(request.getVersionNumber());
            assignment.setAssignedAt(Instant.now());
            assignment.setDueAt(request.getDueAt());
            assignment.setCreatedBy(actor.getReviewerId());
            assignment.setUpdatedBy(actor.getReviewerId());
            int order = 1;
            for (ReviewAnswerContent answer : work.getAnswers()) assignment.getAnswers().add(mapper.snapshot(answer, order++));
            eligibility.requireEligible(assignment);
            submissions.save(assignment);
            List<CreateReviewAssignmentResponse> children = new ArrayList<>();
            for (ReviewAnswerContent answer : work.getAnswers()) {
                if (!SubmissionPeerReviewPlanner.isReviewable(answer.getAnswerType())) continue;
                CreateReviewAssignmentRequest single = new CreateReviewAssignmentRequest();
                single.setSubmissionAssignmentId(assignment.getId());
                single.setAnswerId(answer.getAnswerId());
                single.setReviewerId(reviewerId);
                single.setType(type);
                single.setRubricId(request.getRubricId());
                single.setVersionNumber(request.getVersionNumber());
                single.setDueAt(request.getDueAt());
                // Đối chiếu hai adapter trước khi dùng single-answer writer hiện có.
                ReviewAnswerContent current = answers.load(actor.getTenantId(), answer.getAnswerId());
                if (!sameAnswer(answer, current)) throw new ReviewIntegrationUnavailableException("Answer does not match the submitted work");
                children.add(creator.create(single));
            }
            SubmissionAssignmentResponse createdAssignment = mapper.toCreated(assignment, children);
            changes.record(actor.getTenantId(), assignment.getId(), actor.getReviewerId(), "REVIEW_ASSIGNED", null,
                    createdAssignment, Map.of("assignmentId", assignment.getId(), "assessmentId", assignment.getAssessmentId(),
                            "type", type, "status", "ASSIGNED"));
            result.add(createdAssignment);
            created++;
        }
        return new AutoReviewAssignmentResponse(created, reused, result);
    }

    private void validateExisting(SubmissionReviewAssignment assignment, ReviewSubmittedWork work, UUID reviewerId, AutoReviewAssignmentRequest request) {
        if (!Boolean.TRUE.equals(assignment.getIsActive()) || !assignment.getReviewerId().equals(reviewerId)
                || !assignment.getAssessmentId().equals(work.getAssessmentId()) || !assignment.getOwnerId().equals(work.getOwnerId())
                || !assignment.getRubricId().equals(request.getRubricId()) || !assignment.getVersionNumber().equals(request.getVersionNumber())
                || assignment.isAnonymous() != request.getAnonymous()
                || assignment.getAnswers().size() != work.getAnswers().size()) throw conflict();
        for (int index = 0; index < assignment.getAnswers().size(); index++) {
            SubmissionReviewAnswer saved = assignment.getAnswers().get(index);
            ReviewAnswerContent current = work.getAnswers().get(index);
            if (!saved.getAnswerId().equals(current.getAnswerId()) || saved.getAnswerType() != current.getAnswerType()
                    || !Objects.equals(saved.getQuestionContent(), current.getQuestionContent())
                    || !Objects.equals(saved.getAnswerContent(), current.getAnswerContent()) || !Objects.equals(saved.getLanguage(), current.getLanguage())) throw conflict();
        }
    }

    private List<CreateReviewAssignmentResponse> existingAnswers(SubmissionReviewAssignment assignment) {
        Map<UUID, ReviewAssignment> children = new HashMap<>();
        for (ReviewAssignment child : assignments.findBySubmissionAssignmentIdAndTenantIdAndReviewerIdAndIsActiveTrue(
                assignment.getId(), assignment.getTenantId(), assignment.getReviewerId())) {
            if (!child.getOwnerId().equals(assignment.getOwnerId()) || child.getType() != assignment.getType()
                    || children.put(child.getAnswerId(), child) != null) throw conflict();
        }
        List<CreateReviewAssignmentResponse> result = new ArrayList<>();
        for (SubmissionReviewAnswer answer : assignment.getAnswers()) {
            if (!SubmissionPeerReviewPlanner.isReviewable(answer.getAnswerType())) continue;
            ReviewAssignment child = children.remove(answer.getAnswerId());
            if (child == null || child.getAnswerType() != answer.getAnswerType()) throw conflict();
            ReviewRubricSnapshot snapshot = snapshots.findByAssignment_IdAndTenantId(child.getId(), assignment.getTenantId())
                    .orElseThrow(() -> new ReviewIntegrationUnavailableException("Assigned rubric snapshot is missing"));
            if (!Objects.equals(snapshot.getSourceRubricId(), assignment.getRubricId())
                    || !Objects.equals(snapshot.getSourceVersionNumber(), assignment.getVersionNumber())) throw conflict();
            result.add(answerMapper.toResponse(child, snapshot));
        }
        if (!children.isEmpty()) throw conflict();
        return result;
    }

    private boolean sameAnswer(ReviewAnswerContent first, ReviewAnswerContent second) {
        return second != null && Objects.equals(first.getTenantId(), second.getTenantId())
                && Objects.equals(first.getOwnerId(), second.getOwnerId()) && Objects.equals(first.getAnswerId(), second.getAnswerId())
                && first.getAnswerType() == second.getAnswerType() && Objects.equals(first.getQuestionContent(), second.getQuestionContent())
                && Objects.equals(first.getAnswerContent(), second.getAnswerContent()) && Objects.equals(first.getLanguage(), second.getLanguage());
    }

    private ReviewConflictException conflict() {
        return new ReviewConflictException("Existing submission assignment differs from this plan, rubric, or submitted content; history cannot be replaced");
    }
}
