import { z } from "zod";

export const apiErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  details: z.unknown().optional(),
});

export const apiSuccessSchema = <T extends z.ZodType>(dataSchema: T) =>
  z.object({
    success: z.literal(true),
    data: dataSchema,
  });

export const apiFailureSchema = z.object({
  success: z.literal(false),
  error: apiErrorSchema,
});

export type ApiError = z.infer<typeof apiErrorSchema>;

export type ApiResponse<T> =
  | { success: true; data: T }
  | { success: false; error: ApiError };
