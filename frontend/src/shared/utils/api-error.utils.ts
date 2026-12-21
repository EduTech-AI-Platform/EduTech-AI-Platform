import axios from "axios";

const GENERIC_SERVER_ERROR = "The server could not complete this request. Please try again.";
const INTERNAL_ERROR_PATTERN = /could not execute statement|sql statement:|sql\s*\[|sqlstate|constraint\s*\[|null not allowed for column|org\.hibernate|data integrity violation/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getValidationDetails(errors: unknown): string[] {
  if (!isRecord(errors)) return [];

  return Object.entries(errors).flatMap(([field, value]) => {
    const messages = Array.isArray(value) ? value : [value];
    return messages
      .filter((message): message is string => typeof message === "string" && message.trim().length > 0)
      .map((message) => `${field}: ${message}`);
  });
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError(error) || !error.response) return fallback;

  const { status, data } = error.response;
  if (status >= 500) return GENERIC_SERVER_ERROR;

  const body = isRecord(data) ? data : {};
  const details = getValidationDetails(body.errors);
  if (details.length > 0) return details.join("; ");

  const message = typeof body.message === "string" ? body.message.trim() : "";
  if (message && INTERNAL_ERROR_PATTERN.test(message)) return GENERIC_SERVER_ERROR;
  return message || fallback;
}
