import { z } from "zod";

export const areaSchema = z.enum(["deliverable", "budget", "deadline", "responsibility", "revisions", "exclusion", "requirement"]);
const identifier = z.string().trim().min(1).max(160);
const row = z.object({ id: identifier, area: areaSchema, value: z.string().trim().min(1).max(600) });
export const baselineSchema = z.object({
  projectId: identifier,
  version: z.number().int().nonnegative(),
  requirements: z.array(row).max(100),
}).refine(({ requirements }) => {
  const ids = requirements.map(r => r.id);
  const single = requirements.filter(r => ["budget", "deadline", "revisions"].includes(r.area));
  return new Set(ids).size === ids.length && new Set(single.map(r => r.area)).size === single.length;
});

export type Baseline = z.infer<typeof baselineSchema>;
export type Row = z.infer<typeof row>;

export async function digest(data: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, "0")).join("");
}

export const fingerprint = (input: Baseline) => digest(baselineSchema.parse(input));

const change = z.object({
  id: identifier, area: areaSchema, baselineId: identifier.nullable(),
  kind: z.enum(["added", "removed", "modified", "unclear", "unchanged"]),
  previousValue: z.string().nullable(), proposedValue: z.string().trim().min(1).nullable(),
  evidence: z.array(z.string().min(1)).min(1), reversedExclusion: row.nullable(),
  isPotentialScopeCreep: z.boolean(), clarification: z.boolean(),
});

export const responseSchema = z.object({
  projectId: identifier, version: z.number().int(), proposalId: identifier, fingerprint: identifier,
  reviewRequired: z.boolean(), changes: z.array(change), unchanged: z.array(change),
});

export const approvalSchema = z.object({
  confirmed: z.literal(true), source: z.string().trim().min(1),
  date: z.iso.date(), evidence: z.string().trim().min(1),
});

export const proposalSchema = responseSchema.extend({
  message: z.string(), decisions: z.record(z.string(), z.enum(["accept", "reject", "clarify"])),
  fee: z.string(), timelineImpact: z.string(),
  approval: approvalSchema.extend({ version: z.number().int(), request: z.string() }).optional(),
});
export type Proposal = z.infer<typeof proposalSchema>;
export type Approval = z.infer<typeof approvalSchema>;
