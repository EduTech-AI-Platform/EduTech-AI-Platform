import type { ValidationErrorResponse } from "@/shared/types/common/error";

/**
 * Extracts a clear, user-friendly error message from API errors (Axios, backend responses, validation errors).
 * Handles Spring Boot / Custom API envelopes with { status, message, data: { field: [errors] } } or { errors: { field: [errors] } }.
 */
export function extractApiErrorMessage(
  error: any,
  fallback = "An unexpected error occurred",
): string {
  if (!error) return fallback;

  const rawData: unknown = error.response?.data;

  if (rawData && typeof rawData === "object") {
    const responseData = rawData as ValidationErrorResponse;

    // 1. Check if backend returned field errors in `data` or `errors`
    const fieldErrors = responseData.data || responseData.errors;
    if (fieldErrors && typeof fieldErrors === "object") {
      const messages: string[] = [];
      Object.entries(fieldErrors).forEach(([, msgs]) => {
        if (Array.isArray(msgs)) {
          msgs.forEach((m) => {
            if (typeof m === "string" && m.trim()) {
              messages.push(m.trim());
            }
          });
        } else if (typeof msgs === "string" && (msgs as string).trim()) {
          messages.push((msgs as string).trim());
        }
      });

      if (messages.length > 0) {
        return messages.join(". ");
      }
    }

    // 2. Check if responseData has a meaningful message (not generic "Validation failed")
    if (
      typeof responseData.message === "string" &&
      responseData.message.trim() &&
      responseData.message.toLowerCase() !== "validation failed"
    ) {
      return responseData.message.trim();
    }

    // 3. Fallback to responseData.message if present
    if (typeof responseData.message === "string" && responseData.message.trim()) {
      return responseData.message.trim();
    }
  }

  // 4. If rawData itself is a string
  if (typeof rawData === "string" && rawData.trim()) {
    return rawData.trim();
  }

  // 5. Standard Axios or JS Error message
  if (typeof error.message === "string" && error.message.trim()) {
    return error.message.trim();
  }

  return fallback;
}
