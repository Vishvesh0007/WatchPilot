import { describe, it, expect } from "vitest";
import { z } from "zod";
import { createErrorResponse, handleApiError, ApiError } from "@/lib/validation";

describe("Validation & API Error Envelope", () => {
  it("formats standard error envelope correctly", async () => {
    const res = createErrorResponse("NOT_FOUND", "Resource was not found.", 404, [
      { field: "id", message: "Media ID does not exist" },
    ]);

    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Resource was not found.",
        details: [{ field: "id", message: "Media ID does not exist" }],
      },
    });
  });

  it("handles ApiError instances appropriately", async () => {
    const apiError = new ApiError("FORBIDDEN", "Unauthorized action", 403);
    const res = handleApiError(apiError);

    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.error.code).toBe("FORBIDDEN");
  });

  it("translates ZodError into structured validation details", async () => {
    const schema = z.object({
      title: z.string().min(3),
      year: z.number().int().min(1900),
    });

    const parsed = schema.safeParse({ title: "A", year: 1800 });
    expect(parsed.success).toBe(false);

    if (!parsed.success) {
      const res = handleApiError(parsed.error);
      expect(res.status).toBe(422);
      const body = await res.json();
      expect(body.error.code).toBe("VALIDATION_FAILED");
      expect(body.error.details).toHaveLength(2);
      expect(body.error.details?.[0].field).toBe("title");
      expect(body.error.details?.[1].field).toBe("year");
    }
  });
});
