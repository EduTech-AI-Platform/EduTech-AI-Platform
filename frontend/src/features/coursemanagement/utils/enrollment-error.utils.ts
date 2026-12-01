import { extractApiErrorMessage } from "@/shared/utils/error.utils";
import { isAxiosError } from "axios";

/**
 * Maps raw backend/technical errors from enrollment endpoints to clean,
 * standardized, user-friendly alternative error notifications.
 */
export function getEnrollmentErrorMessage(
  error: unknown,
  fallback = "Unable to process enrollment request"
): string {
  if (!error) return fallback;

  // 1. HTTP Status code level checks
  if (isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 403) {
      return "You do not have permission to modify enrollments.";
    }
    if (status === 404) {
      return "The requested enrollment or class record was not found.";
    }
    if (status === 500) {
      const rawMsg = error.response?.data?.message || "";
      if (!rawMsg || rawMsg.toLowerCase().includes("internal server error")) {
        return "Internal server error. Please try again later or contact support.";
      }
    }
  }

  // 2. Extract raw message from response
  const raw = extractApiErrorMessage(error, fallback).trim();
  const lower = raw.toLowerCase();

  // 3. Known domain error mapping
  if (lower.includes("already enrolled") || lower.includes("đã có trong danh sách")) {
    return "Trainee is already enrolled in this class.";
  }
  if (
    lower.includes("đang học ở một lớp khác") ||
    lower.includes("active in two classes") ||
    lower.includes("actively attending another class")
  ) {
    return "Trainee is actively enrolled in another class. Please use the Transfer Class feature.";
  }
  if (lower.includes("ended date cannot be earlier") || lower.includes("ngày kết thúc không được sớm hơn")) {
    return "End date cannot be earlier than the enrollment date.";
  }
  if (lower.includes("status reason is required") || lower.includes("lý do là bắt buộc")) {
    return "Please specify a reason for this status change.";
  }
  if (lower.includes("ended date is required") || lower.includes("ngày kết thúc là bắt buộc")) {
    return "An effective end date is required for this status change.";
  }
  if (lower.includes("cancelled") || lower.includes("đã hủy")) {
    return "Cannot enroll or transfer trainees into a cancelled class.";
  }
  if (lower.includes("completed") || lower.includes("đã hoàn thành")) {
    return "Cannot enroll or transfer trainees into a completed class.";
  }
  if (lower.includes("inactive trainee") || lower.includes("không hoạt động")) {
    return "Cannot enroll an inactive trainee account.";
  }
  if (lower.includes("dropped_out") || lower.includes("thôi học")) {
    if (lower.includes("tái nhập học") || lower.includes("only be re-enrolled")) {
      return "Dropped-out trainees can only be re-enrolled with Active status.";
    }
    return "Cannot enroll a trainee whose academic status is Dropped Out.";
  }
  if (lower.includes("chỉ có thể chuyển lớp cho học viên đang ở trạng thái active")) {
    return "Only active trainees are eligible for class transfer.";
  }
  if (lower.includes("không thể thay đổi trạng thái của học viên đã kết thúc khóa học")) {
    return "Cannot change status of a trainee who has already completed the course.";
  }
  if (lower.includes("không thể thay đổi trạng thái của học viên đã chuyển lớp")) {
    return "Cannot change status of a trainee who was already transferred.";
  }
  if (lower.includes("expected end date") || lower.includes("enrolled date cannot be after class")) {
    return "Enrollment date cannot be later than the expected class end date.";
  }

  return raw || fallback;
}

