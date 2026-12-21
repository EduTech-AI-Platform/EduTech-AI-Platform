export class InterviewApiError extends Error {
    readonly status: number;

    readonly concurrentLimit: boolean;

    constructor(status: number, message: string, concurrentLimit = false) {
        super(message);
        this.name = "InterviewApiError";
        this.status = status;
        this.concurrentLimit = concurrentLimit;
    }
}

export const HTTP = {
    badRequest: 400,
    forbidden: 403,
    notFound: 404,
    conflict: 409,
    gone: 410,
    payloadTooLarge: 413,
    tooManyRequests: 429,
    unavailable: 503,
} as const;

export const GENERIC_ERROR_MESSAGE = "Something went wrong. Please try again.";

export function messageOf(error: unknown): string {
    return error instanceof Error && error.message ? error.message : GENERIC_ERROR_MESSAGE;
}

export function statusOf(error: unknown): number | null {
    return error instanceof InterviewApiError ? error.status : null;
}
