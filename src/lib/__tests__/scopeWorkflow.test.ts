import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createHash } from "node:crypto";
import { AuditResultSchema, type AuditItem } from "../schema";
import { briefPresentation } from "../briefPresentation";
import { buildBriefDraft } from "../brief";
import { buildStandardBriefPdfDoc } from "../pdfExport";
import { BriefEditor, formatBriefAsText } from "../../components/BriefEditor";
import { analyzeFollowUp } from "../scopeAnalysis";
import { generateWithFailover } from "../llm";
import { fingerprint } from "../scopeContract";
import { ScopeSession } from "../scopeSession";
import { unresolvedInstructions } from "../scopeEvidence";
import { recordedScopeApprovals, history, resumeProposal, approve, confirmBaseline, receiveProposal, requestText, review, scopeBaseline, versionLabel } from "../scopeWorkflow";
import { insertProjectRecord, loadSavedBrief, loadSavedBriefs, loadActiveProjectId, resolveActiveSavedProject, setActiveProjectId, newProjectRecord, updateSavedBrief, type StorageLike } from "../workspaceStore";
import { deriveExclusions } from "../exclusions";
import { expansionCovered, compareBriefSnapshots } from "../scopeVersioning";
import { exportProjectBackup, restoreProjectBackup } from "../workspaceStore";

vi.mock("../llm", () => ({ generateWithFailover: vi.fn() }));

const message = "Add Razorpay payments, increase budget to INR 55,000 and keep the deadline unchanged.";
const approval = { confirmed: true as const, source: "Email", date: "2026-12-14", evidence: "Approved both changes." };
const payment = { clause: 0, area: "deliverable", target: null, kind: "added", value: "Razorpay payments" };
const price = { clause: 1, area: "budget", target: 4, kind: "modified", value: "INR 55,000" };
function fixture(exclusion = "No online payments in V1", originalText = "Website for booking") {
  const item = { category: "constraint", status: "Confirmed", start: null, end: null, confidence: "high", note: null, why: "" };
  const result = AuditResultSchema.parse({
    originalText, projectType: "website", mode: "gemini", warning: null,
    questions: [], items: [
      { ...item, id: "pay", label: "Payments", quote: exclusion },
      { ...item, id: "price", label: "Budget", quote: "INR 45,000" },
      { ...item, id: "revs", label: "Revision limit", quote: null, answer: "2 revisions", status: "Confirmed by client reply" },
    ],
    brief: { projectType: "Website", summary: "Manual summary", openQuestions: [],
      confirmedDeliverables: ["Five-page website", "WhatsApp booking"], clientResponsibilities: ["Client supplies images"],
      timeline: "15 February 2027", budget: "INR 45,000" },
  });
  const p = newProjectRecord(result);
  p.notes = "Manual notes";
  p.deliverableCompletion = [true, false];
  p.decisions.push({ questionId: "custom", source: "Entered by me after a call", answer: "Blue", date: "2026-12-01" });
  return confirmBaseline(p);
}
function kothrudFixture() {
  const pageQuote = "Pages: Home, Bikes, Repairs, About and Contact";
  const originalText = "We need a five-page website for Kothrud Cycles. " + pageQuote +
    ". Customers should book repairs through WhatsApp. No online payments in V1. Budget is INR 45,000. " +
    "Deadline is 15 February 2027. We will provide all photos. Include two revision rounds.";
  const base = { status: "Confirmed" as const, start: null, end: null, confidence: "high" as const,
    note: null, why: "Verified client evidence." };
  const items = [
    { ...base, id: "site", category: "deliverable", label: "Five-page website", quote: "Five-page website for Kothrud Cycles." },
    { ...base, id: "pages", category: "deliverable", label: "Specific pages", quote: pageQuote },
    { ...base, id: "booking", category: "feature", label: "WhatsApp repair booking", quote: "Customers should book repairs through WhatsApp." },
    { ...base, id: "payments", category: "feature", label: "Online payments", quote: "No online payments in V1." },
    { ...base, id: "budget", category: "constraint", label: "Project budget", quote: "INR 45,000" },
    { ...base, id: "deadline", category: "date", label: "Project deadline", quote: "15 February 2027" },
    { ...base, id: "photos", category: "responsibility", label: "Client will provide photos", quote: "We will provide all photos." },
    { ...base, id: "revisions", category: "constraint", label: "Revision limit", quote: "Two revision rounds." },
    { ...base, id: "client-context", category: "context", label: "Business name and context", quote: "Kothrud Cycles is a neighborhood bicycle shop." },
  ] satisfies AuditItem[];
  const result = AuditResultSchema.parse({ originalText, projectType: "website", mode: "gemini", warning: null,
    questions: [], items, brief: buildBriefDraft("website", items) });
  return confirmBaseline(newProjectRecord(result, "Kothrud Cycles"));
}
async function proposed(p = fixture(), text = message, requests: unknown[] = [payment, price]) {
  vi.mocked(generateWithFailover).mockResolvedValueOnce({ mode: "gemini", warning: null, extraction: { requests } });
  const response = await analyzeFollowUp(scopeBaseline(p), text);
  const received = await receiveProposal(p, text, response);
  return review(received, { decisions: Object.fromEntries(response.changes.map(c => [c.id, "accept"])) });
}
function memory(): StorageLike {
  const values = new Map<string, string>();
  return { getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
    removeItem: (key) => { values.delete(key); } };
}

describe("scope review and approval", () => {
  it.each(["No online payments in V1", "Online payment nahi chahiye.", "ऑनलाइन भुगतान नहीं चाहिए।", "ऑनलाइन पेमेंट नको।",
    "ऑनलाइन पेमेंट की सुविधा पहले वर्जन में नहीं चाहिए।", "पहिल्या आवृत्तीत ऑनलाइन पेमेंटची सुविधा नको.", "V1 mein online payment nahi chahiye."])(
    "repairs Gemini requirement classification, lifts %s and counts the budget once", async exclusion => {
      const p = fixture(exclusion);
      const value = "Razorpay online payments in V1";
      const text = message.replace(payment.value, value);
      const before = structuredClone(p);
      const reviewed = await proposed(p, text, [{ ...payment, area: "requirement", value }, price]);
      const proposal = reviewed.proposals[0];
      expect(proposal.changes).toMatchObject([
        { area: "deliverable", reversedExclusion: { value: exclusion } }, { area: "budget" },
      ]);
      const next = await approve(reviewed, proposal.proposalId, approval);
      expect(next.result.brief).toMatchObject({ confirmedDeliverables: ["Five-page website", "WhatsApp booking", value],
        budget: "INR 55,000", timeline: "15 February 2027" });
      expect(next.exclusions).toBe("");
      expect(briefPresentation(next).exclusions).toBe("");
      expect(next.scopeVersions[0].exclusions).toBe(exclusion);
      expect(deriveExclusions(next.result.items)).toBe("");
      expect(next.result.items.map(i => i.label)).toEqual(expect.arrayContaining([value, "Project budget"]));
      expect(next.deliverableCompletion).toEqual([true, false, false]);
      expect(next.scopeVersions[1].brief).toEqual(next.result.brief);
      expect(next.scopeVersions[0]).toEqual(before.scopeVersions[0]);
      expect(next.decisions).toEqual(before.decisions);
      expect(p).toEqual(before);
      expect(compareBriefSnapshots(next.scopeVersions[0], next.scopeVersions[1]))
        .toMatchObject({ addedCount: 1, modifiedCount: 1, removedCount: 0 });
    });

  it("retains preferences as requirements and flags ambiguous additions", async () => {
    const value = "blue color preference";
    const change = { ...payment, area: "requirement", value };
    const p = await proposed(fixture(), "Add " + value, [change]);
    const next = await approve(p, p.proposals[0].proposalId, approval);
    expect(next.result.brief.confirmedDeliverables).not.toContain(value);
    expect(next.result.items.at(-1)).toMatchObject({ label: value, category: "other" });
    vi.mocked(generateWithFailover).mockResolvedValueOnce({ mode: "gemini", warning: null,
      extraction: { requests: [{ ...change, value: "more flexibility" }] } });
    expect((await analyzeFollowUp(scopeBaseline(next), "Add more flexibility")).changes[0].kind).toBe("unclear");
  });

  it("removes only a verified page and preserves the parent, checklist and prior snapshot", async () => {
    const p = fixture(undefined, "Five-page website: Home, Bikes, Repairs, About and Contact.");
    const text = "Remove the Bikes page from the website.";
    const reviewed = await proposed(p, text, [{ ...payment, target: 0, kind: "removed", value: null }]);
    expect(reviewed.proposals[0].changes).toMatchObject([{ kind: "removed", previousValue: "Bikes page" }]);
    const tampered = structuredClone(reviewed);
    const website = scopeBaseline(p).requirements[0];
    Object.assign(tampered.proposals[0].changes[0], { area: "deliverable", baselineId: website.id,
      previousValue: website.value, evidence: [text] });
    await expect(approve(tampered, tampered.proposals[0].proposalId, approval)).rejects.toThrow();
    const next = await approve(reviewed, reviewed.proposals[0].proposalId, approval);
    expect(next.result.brief.confirmedDeliverables).toEqual(["4-page website (Home, Repairs, About, Contact)", "WhatsApp booking"]);
    expect(next.deliverableCompletion).toEqual([true, false]);
    expect(scopeBaseline(next).requirements.filter(r => r.id.startsWith("page:")).map(r => r.value))
      .toEqual(["Home page", "Repairs page", "About page", "Contact page"]);
    expect(next.scopeVersions[0]).toEqual(p.scopeVersions[0]);
    const store = memory();
    insertProjectRecord(next, store);
    expect(restoreProjectBackup(exportProjectBackup(store), memory()).entries[0].result).toEqual(next.result);
  });

  it("uses a recorded page list without overwriting the original decision", async () => {
    const p = fixture();
    p.decisions.push({ ...p.decisions[0], questionId: "page_list", answer: "Home, Bikes, Repairs, About and Contact" });
    const reviewed = await proposed(p, "Remove the Bikes page from the website.", []);
    const next = await approve(reviewed, reviewed.proposals[0].proposalId, approval);
    expect(next.decisions).toEqual(p.decisions);
    expect(scopeBaseline(next).requirements.some(row => row.value.includes("Bikes"))).toBe(false);
    expect(scopeBaseline(next).requirements.some(row => row.value.includes("Blue"))).toBe(true);
  });

  it("requires clarification when only an AI note names the component", async () => {
    const p = fixture();
    p.result.items.push({ ...p.result.items[0], id: "site", category: "deliverable", label: "Five-page website",
      quote: "Website for booking", note: "Home, Bikes, Repairs, About and Contact" });
    vi.mocked(generateWithFailover).mockResolvedValueOnce({ mode: "gemini", warning: null, extraction: { requests: [] } });
    const r = await analyzeFollowUp(scopeBaseline(p), "Remove the Bikes page from the website.");
    expect(r).toMatchObject({ reviewRequired: true, changes: [{ kind: "unclear", proposedValue: null }] });
  });

  it("blocks a kept exclusion even if a stored change is altered after review", async () => {
    const p = fixture();
    const text = "Keep no online payments in V1 and add Stripe payments.";
    const value = "Stripe payments";
    vi.mocked(generateWithFailover).mockResolvedValueOnce({ mode: "gemini", warning: null, extraction: {
      requests: [{ ...payment, area: "requirement", clause: 1, value }] } });
    const result = await analyzeFollowUp(scopeBaseline(p), text);
    expect(result.changes).toMatchObject([{ kind: "unclear", proposedValue: null }]);
    const pending = await receiveProposal(p, text, result);
    const a = pending.proposals[0];
    const c = a.changes[0];
    expect(() => review(pending, { decisions: { [c.id]: "accept" } })).toThrow();
    Object.assign(c, { kind: "added", proposedValue: value, evidence: ["add Stripe payments"],
      reversedExclusion: scopeBaseline(p).requirements[3] });
    a.unchanged = [];
    a.decisions[c.id] = "accept";
    await expect(approve(pending, a.proposalId, approval)).rejects.toThrow(/Conflicting/);
  });

  it("round-trips a complete reviewed and approved project with its question history", async () => {
    const source = memory();
    const destination = memory();
    const p = await proposed();
    p.sentQuestions = [{ ref: "ABCD", questions: [
      { id: "custom", n: 1, question: "Colour?", options: ["Blue", "Red"] },
    ] }];
    p.selectedAnswers = { custom: "Blue" };
    p.proposals[0].fee = "INR 10,000";
    p.proposals[0].timelineImpact = "No change";
    const approved = await approve(p, p.proposals[0].proposalId, approval);
    const [saved] = insertProjectRecord(approved, source);
    const backup = exportProjectBackup(source);
    expect(restoreProjectBackup(backup, destination).entries).toEqual([saved]);
    expect(loadSavedBrief(p.id, destination)).toEqual(saved);
    expect(exportProjectBackup(destination)).toBe(backup);
    const originalV1 = structuredClone(saved.scopeVersions[0]);
    setActiveProjectId(saved.id, destination);
    const reopened = resolveActiveSavedProject(loadSavedBriefs(destination), destination);
    expect(reopened).toEqual(saved);
    expect(reopened?.scopeVersions).toHaveLength(2);
    expect(reopened?.scopeVersions[0]).toEqual(originalV1);
    expect(loadActiveProjectId(destination)).toBe(saved.id);
    expect(exportProjectBackup(destination)).toBe(backup);
    const tampered = JSON.parse(backup);
    tampered.projects[0].proposals[0].approval.version = 9;
    expect(() => restoreProjectBackup(JSON.stringify(tampered), destination)).toThrow(/Rejected/);
    tampered.projects[0].proposals = [];
    expect(() => restoreProjectBackup(JSON.stringify(tampered), destination)).toThrow(/Rejected/);
    expect(exportProjectBackup(destination)).toBe(backup);
  });
  it("uses the server SHA-256 format and effective fields", async () => {
    const p = fixture();
    const b = scopeBaseline(p);
    expect(await fingerprint(b)).toBe(createHash("sha256").update(JSON.stringify(b)).digest("hex"));
    expect(b.requirements.map(r => r.value)).toEqual(["Five-page website", "WhatsApp booking", "Client supplies images",
      "No online payments in V1", "INR 45,000", "15 February 2027", "2 revisions", "custom: Blue"]);
  });

  it("saves review separately, reopens, then applies the Razorpay request in-place as V2", async () => {
    const storage = memory();
    const p = fixture();
    insertProjectRecord(p, storage);
    const original = structuredClone(p);
    const pending = review(await proposed(p), { fee: "INR 10,000", timelineImpact: "No change" });
    updateSavedBrief(p.id, pending, storage, p);
    const saved = loadSavedBrief(p.id, storage)!;
    expect(saved.scopeVersions).toHaveLength(1);
    expect(saved.result).toEqual(p.result);
    const a = saved.proposals[0];
    expect(a.approval).toBeUndefined();
    expect(requestText(a)).toContain("Fee included in revised total: INR 10,000");
    expect(requestText(a)).toContain("lift exclusion");
    const next = await approve(saved, a.proposalId, approval);
    const [v2] = updateSavedBrief(p.id, next, storage, saved);
    expect(v2.id).toBe(p.id);
    expect(v2.scopeVersions.map(v => v.version)).toEqual([1, 2]);
    expect(v2.scopeVersions[0]).toEqual(original.scopeVersions[0]);
    expect(p).toEqual(original);
    expect(v2.result.brief).toMatchObject({ confirmedDeliverables: ["Five-page website", "WhatsApp booking", "Razorpay payments"],
      budget: "INR 55,000", timeline: "15 February 2027", summary: "Manual summary", clientResponsibilities: ["Client supplies images"] });
    expect(v2.deliverableCompletion).toEqual([true, false, false]);
    expect(v2.exclusions).toBe("");
    expect(deriveExclusions(v2.result.items)).toBe("");
    expect(v2.decisions).toEqual(p.decisions);
    expect(v2.notes).toBe(p.notes);
    expect(compareBriefSnapshots(v2.scopeVersions[0], v2.scopeVersions[1])).toMatchObject({ addedCount: 1, modifiedCount: 1, removedCount: 0 });
    expect(versionLabel(v2)).toContain("v2 · Client-approved changes");
    expect(versionLabel({ ...v2, notes: "Edited" })).toContain("Working edits");
    expect(versionLabel(v2, true)).toContain("Unsaved");
    await expect(approve(v2, a.proposalId, approval)).rejects.toThrow();
    expect(() => updateSavedBrief(p.id, next, storage, saved)).toThrow();
  });

  function renderBrief(project: ReturnType<typeof fixture>) {
    const { confirmedClientDecisions, scopeTerms } = briefPresentation(project);
    return renderToStaticMarkup(createElement(BriefEditor, {
      draft: project.result.brief, items: project.result.items, deliverables: [], exclusions: project.exclusions,
      notes: "", confirmedClientDecisions, scopeTerms, approvedVersions: [...recordedScopeApprovals(project).keys()],
      onDraftChange: vi.fn(), onNotesChange: vi.fn(), onReset: vi.fn(),
      onDeliverablesChange: vi.fn(), onExclusionsChange: vi.fn(),
    }));
  }

  it("distinguishes a baseline and a pending expansion from approval", async () => {
    const p = kothrudFixture();
    expect(renderBrief(p)).toContain("No confirmed clarification replies yet.");
    expect(renderBrief(p)).not.toContain("Client approval recorded");
    const pending = await proposed(p);
    expect(pending.proposals[0].changes[0].isPotentialScopeCreep).toBe(true);
    expect(recordedScopeApprovals(pending).size).toBe(0);
  });

  it("shows scope approval separately with or without clarification replies", async () => {
    const pending = await proposed(kothrudFixture());
    const p = await approve(pending, pending.proposals[0].proposalId, approval);
    expect(renderBrief(p)).toContain("No confirmed clarification replies yet.");
    expect(renderBrief(p)).toContain("Client approval recorded for scope changes in v2");
    p.decisions.push({ questionId: "colour", answer: "Indigo", source: "Entered by me after a call", date: "2026-12-01" });
    const html = renderBrief(p);
    expect(html).toContain("Indigo");
    expect(html).toContain("Client approval recorded for scope changes in v2");
    expect(html).not.toContain("No confirmed clarification");
    expect(html).not.toContain(approval.evidence);
  });

  it("requires matching recorded approval for every expansion, regardless of snapshot labels", async () => {
    const pending = await proposed();
    const p = await approve(pending, pending.proposals[0].proposalId, approval);
    const versions = history(p);
    const report = compareBriefSnapshots(versions[0], versions[1]);
    const covered = () => expansionCovered(report, versions, recordedScopeApprovals(p));
    expect(covered()).toBe(true);
    expect(report.scopeCreepWarning).toBe(true);
    expect(report.addedCount).toBe(1);
    const a = p.proposals[0];
    a.decisions[a.changes[0].id] = "reject";
    expect(covered()).toBe(false);
    a.decisions[a.changes[0].id] = "accept";
    a.projectId = "unrelated";
    expect(covered()).toBe(false);
    a.projectId = p.id;
    a.approval!.evidence = " ";
    expect(covered()).toBe(false);
    p.proposals = [];
    expect(covered()).toBe(false);
  });

  it("does not use a later approval to cover a missing intermediate approval", async () => {
    const first = await proposed();
    const v2 = await approve(first, first.proposals[0].proposalId, approval);
    const second = await proposed(v2, "Add reporting dashboard", [{ ...payment, value: "reporting dashboard" }]);
    const v3 = await approve(second, second.proposals[0].proposalId, approval);
    const versions = history(v3);
    const report = compareBriefSnapshots(versions[0], versions[2]);
    expect(expansionCovered(report, versions, recordedScopeApprovals(v3))).toBe(true);
    expect(expansionCovered(report, [versions[0], versions[2]], recordedScopeApprovals(v3))).toBe(false);
    v3.proposals = v3.proposals.filter(a => a.approval?.version === 3);
    expect(expansionCovered(report, versions, recordedScopeApprovals(v3))).toBe(false);
  });

  it("keeps the Kothrud website scope and summaries coherent across V1, V2, and V3", async () => {
    const v1 = kothrudFixture();
    expect(v1.result.brief.confirmedDeliverables).toEqual([
      "Five-page website (Home, Bikes, Repairs, About, Contact)",
      "WhatsApp repair booking",
    ]);
    expect(v1.result.brief.summary).toContain("Kothrud Cycles is a neighborhood bicycle shop.");
    expect(v1.result.brief.summary).toContain("2 confirmed scope item(s)");
    const originalV1 = structuredClone(v1.scopeVersions[0]);
    const v2Message = "Add Razorpay payments, increase budget to INR 55,000 and keep the deadline unchanged.";
    const v2Review = await proposed(v1, v2Message, [
      payment,
      { ...price, clause: 1, value: "INR 55,000" },
    ]);
    const v2 = await approve(v2Review, v2Review.proposals[0].proposalId, approval);
    expect(v2.result.brief.confirmedDeliverables).toEqual([
      "Five-page website (Home, Bikes, Repairs, About, Contact)",
      "WhatsApp repair booking",
      "Razorpay payments",
    ]);
    expect(v2.result.brief.summary).toContain("3 confirmed scope item(s)");
    const copiedAndMarkdown = formatBriefAsText(v2.result.brief,
      v2.result.brief.confirmedDeliverables.map((text, index) => ({ text, completed: v2.deliverableCompletion[index] })),
      v2.exclusions, v2.notes, v2.result.questions);
    expect(copiedAndMarkdown).toContain("Overview: " + v2.result.brief.summary);
    expect(copiedAndMarkdown).toContain("Razorpay payments");
    const standardPdf = buildStandardBriefPdfDoc({
      projectTitle: "Kothrud Cycles Website", date: "2026-12-14", overviewSummary: v2.result.brief.summary,
      confirmedDeliverables: v2.result.brief.confirmedDeliverables,
    });
    const standardPdfText = standardPdf.doc.internal.pages.flat().join("\n");
    expect(standardPdfText).toContain("3 confirmed scope item\\(s\\)");
    expect(standardPdfText.match(/Razorpay payments/g)).toHaveLength(1);
    expect(v2.scopeVersions[0]).toEqual(originalV1);

    const v3Message = "Remove the Bikes page from the website.";
    const v3Review = await proposed(v2, v3Message, [
      { ...payment, clause: 0, target: 0, kind: "removed", value: null },
    ]);
    const pageApproval = { ...approval, source: "Client's email (pasted)" };
    const v3 = await approve(v3Review, v3Review.proposals[0].proposalId, pageApproval);
    expect(v3.result.brief.confirmedDeliverables).toEqual([
      "4-page website (Home, Repairs, About, Contact)",
      "WhatsApp repair booking",
      "Razorpay payments",
    ]);
    expect(v3.result.brief.summary).toContain("3 confirmed scope item(s)");
    expect(v3.result.brief.confirmedDeliverables.filter(value => /Razorpay/i.test(value))).toHaveLength(1);
    expect(briefPresentation(v3).confirmedClientDecisions).toEqual([]);
    const pageEvidence = v3.result.items.find(item => item.id === "pages");
    expect(pageEvidence).toMatchObject({ status: "Confirmed by client reply", answer: "Home, Repairs, About, Contact",
      quote: "Pages: Home, Bikes, Repairs, About and Contact", source: pageApproval.source, date: approval.date,
      replyQuote: approval.evidence });
    expect(scopeBaseline(v3).requirements.some(row => row.value.includes("Bikes"))).toBe(false);
    expect(scopeBaseline(v3).requirements.filter(row => row.id.startsWith("page:")).map(row => row.value))
      .toEqual(["Home page", "Repairs page", "About page", "Contact page"]);
    expect(v3.scopeVersions[0]).toEqual(originalV1);
    expect(v3.scopeVersions[1]).toEqual(v2.scopeVersions[1]);
    expect(compareBriefSnapshots(v3.scopeVersions[1], v3.scopeVersions[2])).toMatchObject({
      addedCount: 0, removedCount: 0, modifiedCount: 1, scopeCreepWarning: false,
    });
    expect(compareBriefSnapshots(v3.scopeVersions[1], v3.scopeVersions[2]).changes).toEqual([
      expect.objectContaining({ area: "Deliverable", kind: "modified",
        previousValue: "Five-page website (Home, Bikes, Repairs, About, Contact)",
        currentValue: "4-page website (Home, Repairs, About, Contact)" }),
    ]);
  });

  it("separates rejected changes without lifting their exclusions", async () => {
    const p = await proposed();
    const a = p.proposals[0];
    const rejected = review(p, { decisions: { ...a.decisions, [a.changes[0].id]: "reject" } });
    expect(requestText(rejected.proposals[0])).toMatch(/Rejected .*Razorpay/);
    const next = await approve(rejected, a.proposalId, approval);
    expect(next.exclusions).toBe(p.exclusions);
    expect(next.result.brief.confirmedDeliverables).toEqual(p.result.brief.confirmedDeliverables);
  });

  it("blocks stale data, cross-project reuse and missing proof", async () => {
    const p = await proposed();
    const a = p.proposals[0];
    await expect(approve(p, a.proposalId, { ...approval, evidence: " " })).rejects.toThrow();
    await expect(receiveProposal(fixture(), message, a)).rejects.toThrow();
    await expect(approve({ ...p, id: "other" }, a.proposalId, approval)).rejects.toThrow();
    p.result.brief.budget = "INR 75,000";
    await expect(approve(p, a.proposalId, approval)).rejects.toThrow(/Stale/);
  });

  it("applies an explicit removal and a deadline edit while preserving completion", async () => {
    const p = await proposed(fixture(), "Remove WhatsApp booking and move deadline to 20 February 2027", [
      { clause: 0, area: "deliverable", target: 1, kind: "removed", value: null },
      { clause: 1, area: "deadline", target: 5, kind: "modified", value: "20 February 2027" },
    ]);
    const v2 = await approve(p, p.proposals[0].proposalId, approval);
    expect(v2.result.brief.confirmedDeliverables).toEqual(["Five-page website"]);
    expect(v2.deliverableCompletion).toEqual([true]);
    expect(v2.result.brief.timeline).toBe("20 February 2027");
  });

  it("does not publish an approval on quota failure", async () => {
    const storage = memory();
    const p = await proposed();
    insertProjectRecord(p, storage);
    const next = await approve(p, p.proposals[0].proposalId, approval);
    storage.setItem = () => { throw new Error("Quota"); };
    expect(() => updateSavedBrief(p.id, next, storage, p)).toThrow("Quota");
    expect(loadSavedBrief(p.id, storage)!.scopeVersions).toHaveLength(1);
    expect(p.proposals[0].approval).toBeUndefined();
  });

  it("captures edited V1 separately from an unapproved audit snapshot", async () => {
    const p = fixture();
    delete p.confirmedBaseline;
    const audit = structuredClone(p.scopeVersions[0]);
    p.result.brief.confirmedDeliverables.unshift("Landing page");
    p.deliverableCompletion.unshift(false);
    expect(versionLabel(p)).toContain("Audit draft");
    const confirmed = confirmBaseline(p);
    expect(confirmed.confirmedBaseline?.deliverables[0].text).toBe("Landing page");
    expect(confirmed.scopeVersions[0]).toEqual(audit);
    expect(versionLabel(confirmed)).toContain("Freelancer baseline");
    const row = scopeBaseline(confirmed).requirements[1];
    expect(row.id).toBe(scopeBaseline(fixture()).requirements[0].id);
    const response = (await proposed()).proposals[0];
    await expect(receiveProposal(p, message, response)).rejects.toThrow();
  });

  it("shows the canonical revision decision once and supersedes it after approval without losing history", async () => {
    const p = fixture();
    p.sentQuestions = [{ ref: "ABCD", questions: [
      { id: "rounds", n: 1, question: "How many revisions?", options: [], linkedItemId: "revs" },
    ] }];
    p.decisions.push({ ...p.decisions[0], questionId: "rounds", answer: "2 revisions", replyQuote: "Only 2 revisions." });
    const before = structuredClone(p);
    const view = briefPresentation(p);
    expect(view.scopeTerms).toEqual([]);
    expect(view.confirmedClientDecisions.filter(d => d.answer === "2 revisions")).toHaveLength(1);
    const pending = await proposed(p, "Increase to 3 revisions", [
      { clause: 0, area: "revisions", target: 6, kind: "modified", value: "3 revisions" },
    ]);
    const next = await approve(pending, pending.proposals[0].proposalId, approval);
    expect(briefPresentation(next).scopeTerms).toEqual(["3 revisions"]);
    expect(briefPresentation(next).confirmedClientDecisions.map(d => d.answer)).toEqual(["Blue"]);
    expect(next.decisions).toEqual(before.decisions);
    expect(next.scopeVersions[0]).toEqual(before.scopeVersions[0]);
    expect(next.originalAnalysis).toEqual(before.originalAnalysis);
    expect(next.proposals[0].approval?.evidence).toBe(approval.evidence);
  });

  it("updates revisions and responsibilities while keeping unrelated evidence", async () => {
    const p = await proposed(fixture(), "Increase to 3 revisions and Team will provide images", [
      { clause: 0, area: "revisions", target: 6, kind: "modified", value: "3 revisions" },
      { clause: 1, area: "responsibility", target: 2, kind: "modified", value: "Team will provide images" },
    ]);
    const next = await approve(p, p.proposals[0].proposalId, approval);
    expect(briefPresentation(next).scopeTerms).toEqual(["3 revisions"]);
    expect(scopeBaseline(next).requirements.find(r => r.area === "revisions")?.value).toBe("3 revisions");
    expect(next.result.brief.clientResponsibilities).toEqual(["Team will provide images"]);
    expect(next.result.items.find(i => i.id === "price")).toEqual(p.result.items.find(i => i.id === "price"));
    expect(next.scopeVersions[0].items.find(i => i.id === "revs")?.answer).toBe("2 revisions");
  });

  it("blocks invalid reversal references and keeps clarification out of the approved request", async () => {
    const p = await proposed();
    const a = p.proposals[0];
    const invalid = structuredClone(a);
    invalid.changes[0].reversedExclusion = null;
    await expect(receiveProposal(p, message, invalid)).rejects.toThrow();
    const edited = review(review(p, { fee: "INR 100" }), {
      decisions: { ...a.decisions, [a.changes[1].id]: "clarify" },
    });
    expect(edited.proposals[0].fee).toBe("");
    expect(() => requestText(edited.proposals[0])).toThrow();
    await expect(approve(edited, a.proposalId, approval)).rejects.toThrow();
  });

  const combined = "Change of plan: add Razorpay online payments in V1. Increase the budget to ₹55,000. Keep the launch deadline unchanged.";
  const gateway = { ...payment, value: "Razorpay online payments in V1" };
  const total = { ...price, value: "₹55,000" };
  const uncertainDeadline = { clause: 2, area: "deadline", target: 5, kind: "unclear", value: null };
  it.each([[[gateway, total]], [[gateway]], [[total]], [[]], [[gateway, total, uncertainDeadline]]])("reconciles combined evidence %#", async requests => {
    const p = await proposed(fixture(), combined, requests);
    const a = p.proposals[0];
    expect(a.changes).toMatchObject([{ proposedValue: gateway.value, reversedExclusion: { value: "No online payments in V1" } },
      { proposedValue: total.value, kind: "modified" }]);
    expect(a.unchanged).toMatchObject([{ area: "deadline" }]);
    const next = await approve(p, a.proposalId, approval);
    expect(next.result.brief).toMatchObject({ budget: total.value, timeline: "15 February 2027" });
    expect(next.exclusions).toBe("");
  });

  it("blocks omitted instructions even with the warning cleared", async () => {
    const p = await proposed(fixture(), message + " Add a customer portal.");
    const a = p.proposals[0];
    a.reviewRequired = false;
    expect(unresolvedInstructions(a)).toEqual(["Add a customer portal"]);
    expect(() => requestText(a)).toThrow();
    await expect(approve(p, a.proposalId, approval)).rejects.toThrow();
  });

  it("rejects an old partial proposal even when the omitted request is labeled unchanged", async () => {
    const p = await proposed(fixture(), combined);
    const a = p.proposals[0];
    const budget = a.changes.pop()!;
    a.unchanged.push({ ...budget, kind: "unchanged", proposedValue: budget.previousValue });
    expect(unresolvedInstructions(a)).toEqual(["Increase the budget to ₹55,000"]);
    await expect(approve(p, a.proposalId, approval)).rejects.toThrow();
  });

  it("does not count one evidence quote as two actionable instructions", async () => {
    const p = await proposed(fixture(), "Add Razorpay payments then add a dashboard", [payment]);
    expect(() => requestText(p.proposals[0])).toThrow();
  });

  it("permits advisory warnings on a complete request", async () => {
    const p = await proposed(fixture(), message + " Thanks!");
    const a = p.proposals[0];
    expect(a.reviewRequired).toBe(true);
    expect(requestText(a)).not.toContain("All other scope");
    await approve(p, a.proposalId, approval);
  });

  it("blocks conflicting totals even with another accepted change", async () => {
    const text = combined + " Set budget to ₹60,000.";
    const p = fixture();
    vi.mocked(generateWithFailover).mockResolvedValueOnce({ mode: "gemini", warning: null, extraction: { requests: [] } });
    const pending = await receiveProposal(p, text, await analyzeFollowUp(scopeBaseline(p), text));
    const a = pending.proposals[0];
    expect(a.changes[1].kind).toBe("unclear");
    a.decisions[a.changes[0].id] = "accept";
    a.decisions[a.changes[1].id] = "clarify";
    await expect(approve(pending, a.proposalId, approval)).rejects.toThrow();
  });

  it("pauses on edit, failure and refresh until explicit validated resume", async () => {
    const p = await proposed();
    const a = p.proposals[0];
    const session = new ScopeSession();
    const save = vi.fn();
    const resume = () => session.run(p, () => resumeProposal(p, a.proposalId), save);
    await resume();
    expect(session.snapshot().activeId).toBe(a.proposalId);
    session.edit("new request", a.message);
    session.edit(a.message, a.message);
    expect(session.snapshot().activeId).toBe("");
    await expect(session.run(p, async () => { throw new Error("timeout"); }, save)).rejects.toThrow();
    expect(session.snapshot().activeId).toBe("");
    await resume();
    expect(save.mock.lastCall?.[0].proposals[0].decisions).toEqual(a.decisions);
    expect(new ScopeSession().snapshot().activeId).toBe("");
    p.result.brief.budget = "INR 70,000";
    await expect(resume()).rejects.toThrow(/Stale/);
    expect(session.snapshot().activeId).toBe("");
  });

  it("invalidates late work and activates only successfully saved results", async () => {
    const p = await proposed();
    const next = await proposed(p, combined, []);
    const session = new ScopeSession();
    const save = vi.fn();
    const late = session.run(p, async () => p, save);
    expect(session.snapshot()).toEqual({ activeId: "", busy: true });
    session.suspend();
    await session.run(p, async () => next, save);
    expect(await late).toBe(false);
    expect(save).toHaveBeenCalledTimes(1);
    expect(session.snapshot().activeId).toBe(next.proposals[0].proposalId);
    await expect(session.run(p, async () => next, () => { throw new Error("quota"); })).rejects.toThrow();
    expect(session.snapshot().activeId).toBe("");
    await expect(session.run(fixture(), async () => next, save)).rejects.toThrow();
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("keeps history inactive when no changes verify", async () => {
    const p = await proposed();
    const session = new ScopeSession();
    const save = vi.fn();
    await session.run(p, async () => p, save);
    vi.mocked(generateWithFailover).mockResolvedValueOnce({ mode: "gemini", warning: null, extraction: { requests: [] } });
    const text = "Add a reporting portal";
    const raw = await analyzeFollowUp(scopeBaseline(p), text);
    await expect(session.run(p, () => receiveProposal(p, text, raw), save)).rejects.toThrow(/No verified/);
    expect(session.snapshot().activeId).toBe("");
    expect(save).toHaveBeenCalledTimes(1);
  });
});
