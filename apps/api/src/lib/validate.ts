import { z } from "zod";
import { HttpError } from "./http-error.js";

/** Converts a ZodError into a `{ field: [messages] }` map (Zod v4-safe). */
export function zodFieldErrors(error: z.ZodError): Record<string, string[]> {
  const details: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const field =
      issue.path.length > 0 ? issue.path.map(String).join(".") : "_";
    (details[field] ??= []).push(issue.message);
  }

  return details;
}

export function validate<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);

  if (!result.success) {
    throw new HttpError(400, "Validation failed", zodFieldErrors(result.error));
  }

  return result.data;
}
