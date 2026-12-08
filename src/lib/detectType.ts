import { z } from "zod";
import rawChecklists from "../../data/checklists.json";

const ChecklistItemSchema = z.object({
  key: z.string(),
  decision: z.string(),
  why: z.string(),
  priority: z.enum(["high", "medium", "low"]),
  weight: z.number().min(1).max(5),
  keywords: z.array(z.string()),
  ask: z.string(),
  options: z.array(z.string()),
});

const ProjectTypeEntrySchema = z.object({
  label: z.string(),
  detectKeywords: z.array(z.string()),
  items: z.array(ChecklistItemSchema),
});

const FeatureTriggerSchema = z.object({
  id: z.string(),
  label: z.string(),
  triggerKeywords: z.array(z.string()),
  appliesTo: z.array(z.string()),
  items: z.array(ChecklistItemSchema),
});

const ChecklistsFileSchema = z.object({
  version: z.string(),
  shared: z.array(ChecklistItemSchema),
  projectTypes: z.object({
    website: ProjectTypeEntrySchema,
    mobile_app: ProjectTypeEntrySchema,
    logo_branding: ProjectTypeEntrySchema,
    social_media: ProjectTypeEntrySchema,
    general: ProjectTypeEntrySchema,
  }),
  featureTriggers: z.array(FeatureTriggerSchema),
});

export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;
export type FeatureTrigger = z.infer<typeof FeatureTriggerSchema>;
export type ChecklistsData = z.infer<typeof ChecklistsFileSchema>;
export type ProjectType = keyof ChecklistsData["projectTypes"];

// Validate checklists.json once on load — fails fast if JSON is ever corrupted
const CHECKLISTS: ChecklistsData = ChecklistsFileSchema.parse(rawChecklists);

export function getChecklists(): ChecklistsData {
  return CHECKLISTS;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function countKeywordMatches(text: string, keywords: string[]): number {
  let score = 0;
  for (const rawKeyword of keywords) {
    const keyword = rawKeyword.trim();
    if (!keyword) continue;
    const regex = new RegExp(`\\b${escapeRegex(keyword)}\\b`, "i");
    if (regex.test(text)) {
      // Multi-word keywords (e.g. "mobile app", "landing page") carry higher signal
      score += keyword.includes(" ") ? 2 : 1;
    }
  }
  return score;
}

export interface DetectedProject {
  projectType: ProjectType;
  label: string;
  confidence: "high" | "medium" | "low";
  triggeredFeatures: FeatureTrigger[];
}

export function detectProjectType(text: string): DetectedProject {
  const candidates: Exclude<ProjectType, "general">[] = [
    "website",
    "mobile_app",
    "logo_branding",
    "social_media",
  ];

  let bestType: ProjectType = "general";
  let bestScore = 0;

  for (const typeKey of candidates) {
    const score = countKeywordMatches(
      text,
      CHECKLISTS.projectTypes[typeKey].detectKeywords
    );
    if (score > bestScore) {
      bestScore = score;
      bestType = typeKey;
    }
  }

  const triggeredFeatures = CHECKLISTS.featureTriggers.filter(
    (trigger) =>
      trigger.appliesTo.includes(bestType) &&
      countKeywordMatches(text, trigger.triggerKeywords) > 0
  );

  return {
    projectType: bestType,
    label: CHECKLISTS.projectTypes[bestType].label,
    confidence: bestScore >= 2 ? "high" : bestScore === 1 ? "medium" : "low",
    triggeredFeatures,
  };
}
