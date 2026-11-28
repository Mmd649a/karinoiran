import { z } from "zod";
const normalizedEmail = z.string().trim().toLowerCase().email().max(191);
export const registerSchema = z.object({ email: normalizedEmail, password: z.string().min(10).max(72), role: z.enum(["CLIENT", "FREELANCER"]).default("FREELANCER") });
export const emailRequestSchema = z.object({ email: normalizedEmail, purpose: z.literal("REGISTER") });
export const emailVerifySchema = z.object({ email: normalizedEmail, code: z.string().regex(/^\d{6}$/), purpose: z.enum(["REGISTER", "LOGIN"]) });
export const loginSchema = z.object({ email: normalizedEmail, password: z.string().min(1).max(72) });
export const projectSchema = z.object({ title: z.string().trim().min(8).max(120), description: z.string().trim().min(30).max(10000), category: z.string().trim().min(2).max(60), budgetMinRial: z.coerce.number().int().positive().max(1000000000000), budgetMaxRial: z.coerce.number().int().positive().max(1000000000000), deadline: z.string().datetime().optional() }).refine(x => x.budgetMaxRial >= x.budgetMinRial, { message: "بازه بودجه درست نیست" });
export const offerSchema = z.object({ projectId: z.string().min(10), priceRial: z.coerce.number().int().positive().max(1000000000000), deliveryDays: z.number().int().min(1).max(365), coverLetter: z.string().trim().min(30).max(3000) });
