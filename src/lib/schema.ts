import { z } from "zod";

export const OutputLanguageSchema = z.enum([
  "English",
  "Hinglish",
  "Hindi",
  "Marathi",
]);

export const replySourceSchema = z.enum([
  "Client's WhatsApp reply (pasted)",
  "Client's email (pasted)",
  "Entered by me after a call",
]);

export const AuditItemSchema = z.object({
  id: z.string(),
  category: z.enum([
    "deliverable",
    "feature",
    "constraint",
    "date",
    "responsibility",
    "context",
    "other",
  ]),
  status: z.enum([
    "Confirmed",
    "Unclear",
    "Missing",
    "Confirmed by client reply",
  ]),
  label: z.string(),
  quote: z.string().nullable(),
  start: z.number().int().nullable(),
  end: z.number().int().nullable(),
  note: z.string().nullable(),
  confidence: z.enum(["high", "medium", "low"]),
  why: z.string(),
  answer: z.string().optional(),
  source: replySourceSchema.optional(),
  date: z.string().optional(),
  replyQuote: z.string().optional(),
});

export const AuditQuestionSchema = z.object({
  id: z.string(),
  decisionKey: z.string(),
  priority: z.enum(["high", "medium", "low"]),
  weight: z.number().min(1).max(5),
  question: z.string(),
  why: z.string(),
  options: z.array(z.string()),
  relatedQuote: z.string().nullable(),
  linkedItemId: z.string().optional(),
});

export const BriefDraftSchema = z.object({
  projectType: z.string(),
  summary: z.string(),
  confirmedDeliverables: z.array(z.string()),
  timeline: z.string(),
  budget: z.string(),
  clientResponsibilities: z.array(z.string()),
  openQuestions: z.array(z.string()),
});

export const AuditResultSchema = z.object({
  originalText: z.string(),
  projectType: z.enum([
    "website",
    "mobile_app",
    "logo_branding",
    "social_media",
    "general",
  ]),
  detectedLanguage: z.string().default("English"),
  outputLanguage: OutputLanguageSchema.default("English"),
  mode: z.enum(["gemini", "groq", "rule-only"]),
  warning: z.string().nullable(),
  items: z.array(AuditItemSchema),
  questions: z.array(AuditQuestionSchema),
  brief: BriefDraftSchema,
});

export type OutputLanguage = z.infer<typeof OutputLanguageSchema>;
export type AuditItem = z.infer<typeof AuditItemSchema>;
export type AuditQuestion = z.infer<typeof AuditQuestionSchema>;
export type BriefDraft = z.infer<typeof BriefDraftSchema>;
export type AuditResult = z.infer<typeof AuditResultSchema>;
