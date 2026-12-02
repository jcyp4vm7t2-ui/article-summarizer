export type ErrorCode =
  | "INVALID_URL"
  | "BLOCKED_URL"
  | "FETCH_FAILED"
  | "NOT_HTML"
  | "TOO_LONG"
  | "NO_CONTENT"
  | "RATE_LIMITED"
  | "LLM_ERROR"
  | "DB_ERROR";

/** An error we expect and can explain to the user. Anything else is a 500. */
export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
