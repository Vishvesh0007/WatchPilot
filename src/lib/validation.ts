import { NextResponse } from "next/server";
import { ZodError } from "zod";

export interface ApiErrorDetail {
  field?: string;
  message: string;
  code?: string;
}

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
  };
}

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number = 400,
    public readonly details?: ApiErrorDetail[]
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function createErrorResponse(
  code: string,
  message: string,
  status: number = 400,
  details?: ApiErrorDetail[]
): NextResponse<ApiErrorEnvelope> {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details && details.length > 0 ? { details } : {}),
      },
    },
    { status }
  );
}

export function handleApiError(err: unknown): NextResponse<ApiErrorEnvelope> {
  if (err instanceof ApiError) {
    return createErrorResponse(err.code, err.message, err.status, err.details);
  }

  if (err instanceof ZodError) {
    const details: ApiErrorDetail[] = err.errors.map((e) => ({
      field: e.path.join("."),
      message: e.message,
      code: e.code,
    }));
    return createErrorResponse(
      "VALIDATION_FAILED",
      "The submitted input failed validation.",
      422,
      details
    );
  }

  const message = err instanceof Error ? err.message : "An unexpected server error occurred.";
  return createErrorResponse("INTERNAL_ERROR", message, 500);
}

export function formatApiError(
  code: string,
  message: string,
  details?: string[] | ApiErrorDetail[]
) {
  const structuredDetails = details?.map((d) => (typeof d === "string" ? { message: d } : d));
  return {
    error: {
      code,
      message,
      details: structuredDetails,
    },
    message,
    details: details?.map((d) => (typeof d === "string" ? d : d.message)),
  };
}
