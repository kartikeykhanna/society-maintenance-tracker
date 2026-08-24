import { z } from "zod";

// Zod validates data at the edge of the system. Anything arriving from a
// browser is untrusted — the form on your site is not the only thing that can
// POST to your API. Parsing turns unknown JSON into a typed object or throws.

export const registerSchema = z.object({
  name: z.string().min(2, "Enter your full name."),
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters."),
  flatNumber: z.string().min(1, "Enter your flat number."),
  // Not accepted from the client — role is decided by the server. Left here as
  // a reminder: never let a signup form choose its own role.
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, "Enter your password."),
});

export const complaintCreateSchema = z.object({
  title: z.string().min(4, "Give it a short title.").max(120),
  description: z.string().min(10, "Describe the problem in a line or two.").max(4000),
  category: z.enum([
    "PLUMBING", "ELECTRICAL", "LIFT", "HOUSEKEEPING",
    "SECURITY", "PARKING", "COMMON_AREA", "OTHER",
  ]),
  photoUrl: z.string().url().optional().nullable(),
  photoId: z.string().optional().nullable(),
});

export const complaintUpdateSchema = z
  .object({
    status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED"]).optional(),
    priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
    note: z.string().max(1000).optional(),
  })
  .refine((v) => v.status || v.priority, {
    message: "Send a status or a priority to change.",
  });

export const noticeCreateSchema = z.object({
  title: z.string().min(4).max(140),
  body: z.string().min(10).max(5000),
  isImportant: z.boolean().default(false),
});

export const settingsSchema = z.object({
  overdueThresholdDays: z.coerce.number().int().min(1).max(90),
});
