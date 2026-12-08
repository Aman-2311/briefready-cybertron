import { z } from "zod";

// 1. Every single fact, unclear phrase, or missing decision follows this shape
export const AuditItemSchema = z.object({
  id: z.string(), // Unique ID so clicking an item highlights its exact quote
  category: z.enum([
    "deliverable",    // What we are building (e.g., menu page, logo)
    "feature",        // Specific functionality (e.g., contact form, UPI payment)
    "constraint",     // Limits (e.g., budget, platform, style)
    "date",           // Deadlines or milestones
    "responsibility", // Who provides photos, text, hosting
    "context",        // Background info only (e.g., "for my bakery") - NOT a requirement
    "other",
  ]),
  status: z.enum(["Confirmed", "Unclear", "Missing"]),
  label: z.string(),              // Short plain-English title (e.g., "Menu page")
  quote: z.string().nullable(),   // Exact words copied from the client's message (null if Missing)
  start: z.number().nullable(),   // Starting character index in originalText (for highlighting)
  end: z.number().nullable(),     // Ending character index in originalText (for highlighting)
  note: z.string().nullable(),    // Explains WHY a word is unclear (e.g., "'modern' is subjective")
  confidence: z.enum(["high", "medium", "low"]),
  why: z.string(),                // Why this item matters before starting work
});

// 2. Every follow-up question to send back to the client follows this shape
export const AuditQuestionSchema = z.object({
  id: z.string(),
  decisionKey: z.string(),        // Matches a key in data/checklists.json (e.g., "deadline")
  priority: z.enum(["high", "medium", "low"]),
  weight: z.number().min(1).max(5), // Used to sort most critical questions to the top
  question: z.string(),           // Plain-English question (no tech jargon)
  why: z.string(),                // One-line reason shown to the freelancer
  options: z.array(z.string()),   // Easy multiple-choice answers for the client
  relatedQuote: z.string().nullable(), // If triggered by an unclear word like "soon"
});

// 3. The editable draft brief (built ONLY by code template, never written directly by AI)
export const BriefDraftSchema = z.object({
  projectType: z.string(),
  summary: z.string(),
  confirmedDeliverables: z.array(z.string()),
  timeline: z.string(),           // Confirmed date OR "To be confirmed"
  budget: z.string(),             // Confirmed budget OR "To be confirmed"
  clientResponsibilities: z.array(z.string()),
  openQuestions: z.array(z.string()),
});

// 4. The final package sent from /api/analyze back to the browser
export const AuditResultSchema = z.object({
  originalText: z.string(),
  projectType: z.enum([
    "website",
    "mobile_app",
    "logo_branding",
    "social_media",
    "general",
  ]),
  mode: z.enum(["gemini", "groq", "rule-only"]), // Shows the user which engine ran
  warning: z.string().nullable(),                // Shown if we fell back to Groq or Rule-Only
  items: z.array(AuditItemSchema),
  questions: z.array(AuditQuestionSchema),
  brief: BriefDraftSchema,
});

// Export TypeScript types automatically from the Zod schemas (one source of truth)
export type AuditItem = z.infer<typeof AuditItemSchema>;
export type AuditQuestion = z.infer<typeof AuditQuestionSchema>;
export type BriefDraft = z.infer<typeof BriefDraftSchema>;
export type AuditResult = z.infer<typeof AuditResultSchema>;