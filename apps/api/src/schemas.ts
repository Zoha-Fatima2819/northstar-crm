import { z } from "zod";
import { ACTIVITY_TYPES, DEAL_STAGES } from "@fullstack/shared";

const emailSchema = z
  .string()
  .trim()
  .min(3)
  .max(254)
  .email("Enter a valid email address")
  .transform((value) => value.toLowerCase());

const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(200);

const uuidSchema = z.string().uuid("Invalid identifier");

const nullableUuid = z.union([uuidSchema, z.literal(""), z.null()]).optional();

const nullableText = (max: number) =>
  z
    .union([z.string().trim().max(max), z.literal(""), z.null()])
    .optional();

const nameSchema = z.string().trim().min(1, "Name is required").max(120);

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  inviteCode: z.string().trim().max(200).optional(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required").max(200),
});

export const profileSchema = z.object({
  name: nameSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: passwordSchema,
});

export const companySchema = z.object({
  name: z.string().trim().min(1, "Company name is required").max(160),
  website: nullableText(300),
  industry: nullableText(120),
  phone: nullableText(60),
  notes: nullableText(5_000),
  ownerId: nullableUuid,
});

export const contactSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(80),
  lastName: z.string().trim().min(1, "Last name is required").max(80),
  email: z
    .union([z.string().trim().email("Enter a valid email").max(254), z.literal(""), z.null()])
    .optional(),
  phone: nullableText(60),
  title: nullableText(120),
  companyId: nullableUuid,
  ownerId: nullableUuid,
  notes: nullableText(5_000),
});

export const dealSchema = z.object({
  title: z.string().trim().min(1, "Deal title is required").max(160),
  companyId: nullableUuid,
  contactId: nullableUuid,
  valueCents: z.coerce.number().int().min(0).max(1_000_000_000_000),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Use a 3-letter currency code")
    .default("USD"),
  stage: z.enum(DEAL_STAGES),
  expectedCloseDate: z
    .union([
      z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
      z.literal(""),
      z.null(),
    ])
    .optional(),
  ownerId: nullableUuid,
  notes: nullableText(5_000),
});

export const activitySchema = z.object({
  type: z.enum(ACTIVITY_TYPES),
  subject: z.string().trim().min(1, "Subject is required").max(200),
  body: nullableText(5_000),
  companyId: nullableUuid,
  contactId: nullableUuid,
  dealId: nullableUuid,
  dueAt: z
    .union([z.string().datetime({ offset: true }), z.literal(""), z.null()])
    .optional(),
  completedAt: z
    .union([z.string().datetime({ offset: true }), z.literal(""), z.null()])
    .optional(),
});

export const activityCompleteSchema = z.object({
  completed: z.boolean(),
});

export const createUserSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  role: z.enum(["admin", "member"]).default("member"),
});

export const updateUserSchema = z.object({
  role: z.enum(["admin", "member"]).optional(),
  isActive: z.boolean().optional(),
  password: passwordSchema.optional(),
});

export const idParamSchema = z.object({
  id: uuidSchema,
});
