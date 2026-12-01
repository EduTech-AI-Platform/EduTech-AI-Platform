package org.example.gradingservice.controller;

import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.example.gradingservice.dto.*;
import org.example.gradingservice.enums.ReviewType;
import org.example.gradingservice.service.impl.AutoReviewAssignmentService;
import org.example.gradingservice.service.impl.ReviewAssignmentManagementService;
import org.example.gradingservice.service.impl.ReviewRoundManagementService;
import org.example.gradingservice.service.impl.ReviewManagementListService;
import org.example.gradingservice.service.impl.SubmissionReviewWorkflowService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/answer-reviews")
@RequiredArgsConstructor
public class AnswerReviewController {
    private final SubmissionReviewWorkflowService workflow;
    private final org.example.gradingservice.service.impl.ReviewAiService ai;
    private final AutoReviewAssignmentService assignmentService;
    private final ReviewAssignmentManagementService management;
    private final ReviewRoundManagementService roundManagement;
    private final ReviewManagementListService managementList;

    @PostMapping("/assignments/{id}/ai-proposals")
    public ResponseEntity<ReviewAiProposal> aiProposal(@PathVariable UUID id,@Valid @RequestBody GenerateAiReviewRequest request) {
        return ResponseEntity.ok(ai.generate(id,request.getRequestId(),false));
    }
    @PostMapping("/instructor/assignments/{id}/ai-proposals")
    public ResponseEntity<ReviewAiProposal> instructorAiProposal(@PathVariable UUID id,@Valid @RequestBody GenerateAiReviewRequest request) {
        return ResponseEntity.ok(ai.generate(id,request.getRequestId(),true));
    }

    @GetMapping("/instructor/assignments")
    public ResponseEntity<List<InstructorQueueItem>> instructorQueue(@RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) { return ResponseEntity.ok(workflow.instructorQueue(page,size)); }

    @GetMapping("/instructor/assignments/{id}")
    public ResponseEntity<InstructorReviewResponse> instructorForm(@PathVariable UUID id) {
        return ResponseEntity.ok(workflow.instructorForm(id));
    }

    @PostMapping("/instructor/assignments/{id}/approval")
    public ResponseEntity<InstructorReviewResponse> approve(@PathVariable UUID id,@Valid @RequestBody ApproveReviewRequest request) {
        return ResponseEntity.ok(workflow.approve(id,request));
    }

    @PostMapping("/assignments")
    @Operation(summary = "01. Phân công đánh giá tự động (SELF / PEER / INSTRUCTOR)",
            description = "Chọn query parameter type=PEER để phân công chấm chéo theo vòng hoặc type=SELF để tự chấm. SELF/INSTRUCTOR yêu cầu anonymous=false. INSTRUCTOR giao cho giảng viên phụ trách do server xác định.")
    public ResponseEntity<AutoReviewAssignmentResponse> createAssignment(@RequestParam ReviewType type,
            @Valid @RequestBody AutoReviewAssignmentRequest request) {
        return ResponseEntity.ok(assignmentService.assign(request, type));
    }

    @GetMapping("/management/assignments")
    @Operation(summary = "00. Danh sách phân công dành cho người quản lý",
            description = "Phân trang trong tenant và assessment thuộc quyền ASSIGN. Có cả yêu cầu đã hủy, tiến độ và tiêu chí snapshot; không dùng danh sách learner để quản lý.")
    public ResponseEntity<ReviewManagementPageResponse> listManagedAssignments(@RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(managementList.list(page, size));
    }

    @GetMapping("/assignments/{assignmentId}/management")
    @Operation(summary = "01a. [Optional] Xem thông tin quản lý phân công", description = "Chỉ người quản lý đúng scope. Lấy managementVersion trước khi sửa hạn. Khi hủy, dùng assessmentId/type và API quản lý yêu cầu đánh giá.")
    public ResponseEntity<ReviewAssignmentManagementResponse> getManagement(@PathVariable UUID assignmentId) {
        return ResponseEntity.ok(management.get(assignmentId));
    }

    @PatchMapping("/assignments/{assignmentId}")
    @Operation(deprecated = true, summary = "[Legacy] Sửa hạn từng phân công", description = "Chỉ sửa dueAt của phân công chưa hoàn thành; null bỏ hạn. Giữ nguyên người chấm, rubric và kết quả đã có.")
    public ResponseEntity<ReviewAssignmentManagementResponse> updateAssignment(@PathVariable UUID assignmentId,
            @Valid @RequestBody UpdateReviewAssignmentRequest request) {
        return ResponseEntity.ok(management.update(assignmentId, request));
    }

    @GetMapping("/assessments/{assessmentId}/review-configuration")
    @Operation(summary = "01c. [Optional] Xem yêu cầu đánh giá của assessment", description = "Chọn SELF hoặc PEER. Lấy managementVersion của yêu cầu trước khi hủy; không phải version sửa hạn từng phân công.")
    public ResponseEntity<ReviewRoundResponse> getReviewConfiguration(@PathVariable UUID assessmentId, @RequestParam ReviewType type) {
        return ResponseEntity.ok(roundManagement.get(assessmentId, type));
    }

    @PatchMapping("/assessments/{assessmentId}/assignments")
    @Operation(summary = "01d. Sửa hạn chung của yêu cầu đánh giá",
            description = "Cập nhật đồng loạt hạn của các phân công chưa hoàn thành thuộc assessment và SELF/PEER đang chọn trong một transaction. expectedVersion lấy từ review-configuration; null bỏ hạn. Giữ nguyên bài đã hoàn thành, rubric và kết quả. Không sửa yêu cầu đã hủy.")
    public ResponseEntity<ReviewRoundResponse> updateAssessmentReviewDeadline(@PathVariable UUID assessmentId,
            @RequestParam ReviewType type, @Valid @RequestBody UpdateReviewAssignmentRequest request) {
        return ResponseEntity.ok(roundManagement.updateDeadline(assessmentId, type, request));
    }

    @DeleteMapping("/assessments/{assessmentId}/assignments")
    @Operation(summary = "01e. [Optional] Hủy yêu cầu đánh giá của assessment", description = "Xóa mềm toàn bộ phân công của assessment và type SELF/PEER đã chọn; giữ kết quả và snapshot, không ảnh hưởng loại khác hoặc assessment khác.")
    public ResponseEntity<Void> cancelAssessmentReviews(@PathVariable UUID assessmentId, @RequestParam ReviewType type, @RequestParam long expectedVersion) {
        roundManagement.cancel(assessmentId, type, expectedVersion);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/assignments")
    @Operation(summary = "02. Xem danh sách bài được giao",
            description = "Người đánh giá lấy assignmentId của bài muốn chấm từ danh sách trả về.")
    public ResponseEntity<AssignedReviewPageResponse> getAssignedReviews(@RequestParam(required = false) ReviewType type,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(workflow.list(type, page, size));
    }

    @GetMapping("/assignments/{assignmentId}/form")
    @Operation(summary = "03. Mở form đánh giá: bài làm và tiêu chí",
            description = "Dùng assignmentId từ bước 02. Trả danh sách câu hỏi, câu trả lời và rubric trong từng câu tự luận/lập trình. Câu trắc nghiệm có reviewable=false và rubric=null. Phân công cũ chỉ được xem.")
    public ResponseEntity<SubmissionReviewFormResponse> getForm(@PathVariable UUID assignmentId) {
        return ResponseEntity.ok(workflow.form(assignmentId));
    }

    @PostMapping("/assignments/{assignmentId}/reviews/batch")
    @Operation(summary = "04. Gửi đánh giá toàn bộ bài (batch)",
            description = "Gửi đủ các câu tự luận/lập trình và đủ tiêu chí lấy từ bước 03. Toàn bộ điểm và nhận xét được lưu cùng một transaction.")
    public ResponseEntity<List<AnswerReviewResponse>> submitSubmissionReview(@PathVariable UUID assignmentId,
            @Valid @RequestBody SubmitSubmissionReviewRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(workflow.submitAll(assignmentId, request));
    }

    @GetMapping("/assignments/{assignmentId}/reviews")
    @Operation(summary = "05. Xem lại đánh giá đã gửi",
            description = "Người đánh giá dùng assignmentId để xem lại điểm và nhận xét mình đã gửi.")
    public ResponseEntity<List<AnswerReviewResponse>> getSubmittedReviews(@PathVariable UUID assignmentId) {
        return ResponseEntity.ok(workflow.results(assignmentId));
    }

    @GetMapping("/submissions/{submissionId}/received-reviews")
    @Operation(summary = "06. Xem kết quả đánh giá nhận được",
            description = "Chủ bài dùng submissionId của mình để xem kết quả đã được công bố; áp dụng chính sách ẩn danh.")
    public ResponseEntity<List<ReceivedSubmissionReviewResponse>> getReceivedReviews(@PathVariable UUID submissionId) {
        return ResponseEntity.ok(workflow.received(submissionId));
    }
}
