import { z } from "zod";
import { NIGERIAN_STATES, normalizePhone } from "../utils/nigeria";

const name = (label: string) =>
  z.string().trim().min(1, `Enter ${label}`).max(100);

// transform = clean the value; addIssue = reject it with a message
const phone = z.string().transform((value, ctx) => {
  const normalized = normalizePhone(value);
  if (!normalized) {
    ctx.addIssue({
      code: "custom",
      message: "Enter a valid Nigerian phone number",
    });
    return z.NEVER;
  }
  return normalized;
});

const optionalPhone = z.string().transform((value, ctx) => {
  if (value.trim() === "") return null;
  const normalized = normalizePhone(value);
  if (!normalized) {
    ctx.addIssue({
      code: "custom",
      message: "Enter a valid Nigerian phone number",
    });
    return z.NEVER;
  }
  return normalized;
});

export const profileSchema = z.object({
  firstName: name("your first name").max(50),
  lastName: name("your last name").max(50),
  phone: optionalPhone,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password"),
  newPassword: z.string().min(8, "Use at least 8 characters").max(128),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Enter your password"),
});

export const addressSchema = z.object({
  fullName: name("the recipient’s name"),
  phone,
  line1: name("the street address").max(120),
  line2: z
    .string()
    .trim()
    .max(120)
    .nullish()
    .transform((v) => (v ? v : null)),
  city: name("the city or town").max(60),
  state: z.enum(NIGERIAN_STATES, { message: "Choose a state" }),
  isDefault: z.boolean().optional().default(false),
});

export type ProfileInput = z.infer<typeof profileSchema>;
export type AddressInput = z.infer<typeof addressSchema>;
