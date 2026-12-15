import { runLiveGuide } from "../liveGuide";
import {
  clearSavedBriefs,
  deleteSavedBrief,
  loadContacts,
  loadSavedBrief,
  loadSavedBriefs,
  loadStoredTheme,
  loadWorkspaceSettings,
  saveBriefToHistory,
  saveContact,
  saveStoredTheme,
  saveWorkspaceSettings,
  updateSavedBrief,
  newProjectRecord,
  insertProjectRecord,
  replaceDeliverables,
  projectDeliverables,
  withAuditItems,
  appendDistinctReplyNotes,
  loadActiveProjectId,
  setActiveProjectId,
  clearActiveProjectId,
  resolveActiveSavedProject,
  saveProjectAndActivate,
  questionSnapshot,
  unresolvedQuestions,
  recordQuestionDecisions,
  type StorageLike,
} from "../workspaceStore";
import { describe, expect, it } from "vitest";
import { guardInput } from "../guard";
import { detectVagueWords } from "../vague";
import { runPrescan } from "../prescan";
import { verifyExtractedItems } from "../verify";
import { buildBriefDraft } from "../brief";
import { consolidateChatTexts } from "../chatImport";
import { AuditResultSchema } from "../schema";


describe("guardInput (validation & PII masking)", () => {
  it("rejects empty and oversized inputs", () => {
    const empty = guardInput("   ");
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.status).toBe(400);

    const huge = guardInput("a".repeat(5001));
    expect(huge.ok).toBe(false);
    if (!huge.ok) expect(huge.status).toBe(413);
  });

  it("masks emails and phone numbers for LLM while keeping original text intact", () => {
    const raw =
      "Need a bakery website. Contact me at owner@bakery.in or +91 98765 43210.";
    const res = guardInput(raw);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.cleanText).toContain("owner@bakery.in");
      expect(res.llmSafeText).toContain("[EMAIL_REDACTED]");
      expect(res.llmSafeText).toContain("[PHONE_REDACTED]");
      expect(res.redactedCount).toBe(2);
    }
  });
});

describe("detectVagueWords (English + Hinglish + spec rules)", () => {
  it("flags modern, similar to, simpler, and before the festival on the restaurant spec case", () => {
    const text =
      "I need a modern website for my restaurant. Customers should see the menu and order food. Make it similar to Swiggy but simpler. I need it before the festival.";
    const hits = detectVagueWords(text).map((h) => h.term);
    expect(hits).toEqual(
      expect.arrayContaining([
        "modern",
        "similar to",
        "simpler",
        "before the festival",
      ])
    );
  });

  it("flags Hinglish vague terms and ignores 'low' without budget context", () => {
    const hinglish = "Mujhe jaldi ek sasta website chahiye, Swiggy jaisa.";
    const hits = detectVagueWords(hinglish).map((h) => h.term);
    expect(hits).toEqual(expect.arrayContaining(["jaldi", "sasta", "jaisa"]));

    expect(detectVagueWords("Need a low maintenance portfolio website")).toEqual(
      []
    );
    expect(
      detectVagueWords("Need a portfolio website, budget is low").map(
        (h) => h.term
      )
    ).toContain("low");
  });
});

describe("runPrescan (facts & scope contradictions)", () => {
  it("flags one-page site vs multi-system contradiction", () => {
    const res = runPrescan(
      "Build a simple one-page site with a blog, shop, login system and admin dashboard. Budget is low."
    );
    expect(res.tensions.some((t) => t.id === "one-page-vs-multi-system")).toBe(
      true
    );
  });

  it("extracts explicit dates and rupee budgets", () => {
    const res = runPrescan("Launch by 15 Dec 2026 with a budget of ₹25,000.");
    expect(res.facts.some((f) => f.kind === "date")).toBe(true);
    expect(res.facts.some((f) => f.kind === "money")).toBe(true);
  });
});

describe("verifyExtractedItems (anti-hallucination quote verifier)", () => {
  it("verifies exact quotes (including Hinglish/Hindi) and demotes fabricated claims", () => {
    const original =
      "Mujhe apne restaurant ke liye website chahiye. Customers menu dekh sakein aur food order kar sakein.";

    const summary = verifyExtractedItems(original, [
      {
        category: "feature",
        status: "Confirmed",
        label: "View menu and order food",
        quote: "menu dekh sakein aur food order kar sakein",
        note: null,
        confidence: "high",
        why: "Explicitly stated by client.",
        coveredDecisionKey: "page_list",
      },
      {
        category: "deliverable",
        status: "Confirmed",
        label: "iOS mobile app with push notifications",
        quote: "build an iOS app with push alerts",
        note: null,
        confidence: "high",
        why: "Hallucinated by AI.",
        coveredDecisionKey: null,
      },
    ]);

    expect(summary.rejectedQuoteCount).toBe(1);

    const verifiedItem = summary.items[0];
    expect(verifiedItem.wasDemoted).toBe(false);
    expect(verifiedItem.status).toBe("Confirmed");
    expect(
      original.slice(verifiedItem.start ?? 0, verifiedItem.end ?? 0)
    ).toBe("menu dekh sakein aur food order kar sakein");

    const demotedItem = summary.items[1];
    expect(demotedItem.wasDemoted).toBe(true);
    expect(demotedItem.status).toBe("Missing");
    expect(demotedItem.quote).toBeNull();
  });
});

describe("buildBriefDraft (no invented fields)", () => {
  it("keeps unconfirmed timeline and budget as 'To be confirmed' and excludes Unclear/Missing items", () => {
    const brief = buildBriefDraft("website", [
      {
        id: "1",
        category: "feature",
        status: "Confirmed",
        label: "Online menu page",
        quote: "see the menu",
        start: 0,
        end: 12,
        note: null,
        confidence: "high",
        why: "Explicitly requested.",
      },
      {
        id: "2",
        category: "constraint",
        status: "Unclear",
        label: "Modern look",
        quote: "modern",
        start: 0,
        end: 6,
        note: "Subjective",
        confidence: "high",
        why: "Needs examples.",
      },
      {
        id: "3",
        category: "constraint",
        status: "Missing",
        label: "Payment method",
        quote: null,
        start: null,
        end: null,
        note: null,
        confidence: "high",
        why: "Not mentioned.",
      },
    ]);

    expect(brief.confirmedDeliverables).toEqual(["Online menu page"]);
    expect(brief.timeline).toBe("To be confirmed");
    expect(brief.budget).toBe("To be confirmed");
  });
});

describe("consolidateChatTexts & schema validation", () => {
  it("strips WhatsApp system lines and sorts messages chronologically", () => {
    const chat = [
      "12/08/26, 4:10 pm - System: Messages and calls are end-to-end encrypted.",
      "12/08/26, 4:15 pm - Client: Also need WhatsApp order button.",
      "12/08/26, 4:11 pm - Client: Need a bakery website with menu.",
      "12/08/26, 4:12 pm - Client: <Media omitted>",
    ].join("\n");

    const res = consolidateChatTexts([chat]);
    expect(res.messageCount).toBe(2);
    expect(res.skippedSystemLines).toBe(2);
    expect(res.consolidatedText.indexOf("bakery website")).toBeLessThan(
      res.consolidatedText.indexOf("WhatsApp order button")
    );
  });

  it("rejects malformed AI/API payloads at runtime", () => {
    const parsed = AuditResultSchema.safeParse({
      originalText: "hello",
      projectType: "invalid_type",
      items: "not-an-array",
    });
    expect(parsed.success).toBe(false);
  });
});
describe("runLiveGuide (offline browser hints)", () => {
  it("returns null below 20 characters and detects facts, vague words, and hints at 20+", () => {
    expect(runLiveGuide("short text")).toBeNull();

    const snap = runLiveGuide(
      "Need a modern website for my bakery by 15 January with a ₹25,000 budget."
    );
    expect(snap).not.toBeNull();
    if (snap) {
      expect(snap.projectType).toBe("website");
      expect(snap.vagueHits.map((h) => h.term)).toContain("modern");
      expect(snap.factChips.map((c) => c.label)).toEqual(
        expect.arrayContaining(["Date: 15 January", "Budget: ₹25,000"])
      );
      expect(snap.totalKeyDecisions).toBeGreaterThan(0);
      expect(snap.uncoveredHints.length).toBeGreaterThan(0);
    }
  });
});

describe("workspaceStore (Saved Briefs, Contacts, Settings & Themes)", () => {
  function createMemoryStorage(): StorageLike {
    const store = new Map<string, string>();
    return {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => {
        store.set(k, v);
      },
      removeItem: (k) => {
        store.delete(k);
      },
    };
  }

  const key = "briefready_saved_briefs_v1";
  const sample = AuditResultSchema.parse({
      originalText: "We need a bakery website with a menu page.",
      projectType: "website",
      mode: "gemini",
      warning: null,
      items: [],
      questions: [],
      brief: {
        projectType: "Website",
        summary: "Bakery website",
        confirmedDeliverables: ["Menu page"],
        timeline: "To be confirmed",
        budget: "To be confirmed",
        clientResponsibilities: ["To be confirmed"],
        openQuestions: [],
      },
  });

  it("saves, deletes, and clears briefs and saves contacts in localStorage", () => {
    const storage = createMemoryStorage();
    const afterSave = saveBriefToHistory(sample, "Rohan Bakery", storage);
    expect(afterSave).toHaveLength(1);
    expect(afterSave[0].clientName).toBe("Rohan Bakery");
    expect(loadSavedBriefs(storage)).toHaveLength(1);

    const afterDelete = deleteSavedBrief(afterSave[0].id, storage);
    expect(afterDelete).toHaveLength(0);

    saveBriefToHistory(sample, "Rohan Bakery", storage);
    expect(clearSavedBriefs(storage)).toHaveLength(0);

    const contacts = saveContact(
      {
        name: "Rohan Joshi",
        company: "Pune Bakes",
        channel: "WhatsApp",
        notes: "Needs menu + ordering",
      },
      storage
    );
    expect(contacts).toHaveLength(1);
    expect(loadContacts(storage)[0].company).toBe("Pune Bakes");
  });

  it("creates separate projects with identical requests and updates only the specified ID", () => {
    const storage = createMemoryStorage();
    const [first] = saveBriefToHistory(sample, "First", storage);
    const [second] = saveBriefToHistory(sample, "Second", storage);
    expect(first.id).not.toBe(second.id);
    expect(loadSavedBriefs(storage)).toHaveLength(2);
    const [updated] = updateSavedBrief(first.id, { title: "Revised" }, storage);
    expect(updated).toMatchObject({ id: first.id, createdAt: first.createdAt, title: "Revised" });
    expect(loadSavedBrief(second.id, storage)).toEqual(second);
    expect(() => updateSavedBrief("unknown", {}, storage)).toThrow("not found");
  });

  it("persists and restores the selected validated project without rewriting history", () => {
    const storage = createMemoryStorage();
    const saved = newProjectRecord(sample, "Selected client");
    saveProjectAndActivate(saved.id, () => insertProjectRecord(saved, storage), storage);
    const before = storage.getItem(key);

    expect(loadActiveProjectId(storage)).toBe(saved.id);
    expect(resolveActiveSavedProject(loadSavedBriefs(storage), storage)).toEqual(saved);
    expect(storage.getItem(key)).toBe(before);
  });

  it("switches the active pointer when selecting a different saved project", () => {
    const storage = createMemoryStorage();
    const [first] = saveBriefToHistory(sample, "First", storage);
    const [second] = saveBriefToHistory(sample, "Second", storage);
    setActiveProjectId(first.id, storage);
    setActiveProjectId(second.id, storage);
    expect(resolveActiveSavedProject(loadSavedBriefs(storage), storage)?.id).toBe(second.id);
  });

  it("clears the active pointer for a new project and active deletion, but preserves it for unrelated deletion", () => {
    const storage = createMemoryStorage();
    const [active] = saveBriefToHistory(sample, "Active", storage);
    const [unrelated] = saveBriefToHistory(sample, "Unrelated", storage);
    const [other] = saveBriefToHistory(sample, "Other", storage);
    setActiveProjectId(active.id, storage);
    deleteSavedBrief(unrelated.id, storage);
    expect(loadActiveProjectId(storage)).toBe(active.id);
    deleteSavedBrief(active.id, storage);
    expect(loadActiveProjectId(storage)).toBeNull();

    setActiveProjectId(other.id, storage);
    clearActiveProjectId(storage);
    expect(loadActiveProjectId(storage)).toBeNull();
    setActiveProjectId(other.id, storage);
    clearSavedBriefs(storage);
    expect(loadActiveProjectId(storage)).toBeNull();
  });

  it("returns an empty selection for missing, malformed or stale active IDs", () => {
    const storage = createMemoryStorage();
    saveBriefToHistory(sample, "Latest", storage);
    const projects = loadSavedBriefs(storage);
    expect(resolveActiveSavedProject(projects, storage)).toBeNull();
    storage.setItem("briefready_active_project_id_v1", "  ");
    expect(resolveActiveSavedProject(projects, storage)).toBeNull();
    expect(storage.getItem("briefready_active_project_id_v1")).toBeNull();
    storage.setItem("briefready_active_project_id_v1", "deleted-project-id");
    expect(resolveActiveSavedProject(projects, storage)).toBeNull();
    expect(storage.getItem("briefready_active_project_id_v1")).toBeNull();
  });

  it("handles storage failures and never points to a project whose save failed", () => {
    const storage = createMemoryStorage();
    const project = newProjectRecord(sample);
    const failing: StorageLike = {
      getItem: () => { throw new Error("Storage blocked"); },
      setItem: () => { throw new Error("Storage blocked"); },
      removeItem: () => { throw new Error("Storage blocked"); },
    };
    expect(loadActiveProjectId(failing)).toBeNull();
    expect(() => clearActiveProjectId(failing)).not.toThrow();
    expect(setActiveProjectId(project.id, failing)).toBe(false);
    expect(() => saveProjectAndActivate(project.id, () => { throw new Error("Quota"); }, storage)).toThrow("Quota");
    expect(loadActiveProjectId(storage)).toBeNull();
  });

  it("round-trips a complete record and isolates scope versions", () => {
    const storage = createMemoryStorage();
    const [first] = saveBriefToHistory(sample, "First", storage);
    const [second] = saveBriefToHistory(sample, "Second", storage);
    const result = AuditResultSchema.parse({
      ...sample,
      brief: { ...sample.brief, summary: "Approved brief" },
      items: [{
        id: "menu", category: "deliverable", status: "Confirmed by client reply",
        label: "Menu page", quote: null, start: null, end: null, note: null,
        confidence: "high", why: "Client reply", answer: "Yes",
        source: "Client's email (pasted)", date: "2026-12-14", replyQuote: "Yes, include menu",
      }],
      questions: [{
        id: "q-menu", decisionKey: "menu", priority: "high", weight: 5,
        question: "Include a menu?", why: "Confirm scope", options: ["Yes", "No"],
        relatedQuote: null, linkedItemId: "menu",
      }],
    });
    const changes = {
      result,
      deliverableCompletion: [true],
      exclusions: "Online orders",
      notes: "Client provides photos",
      selectedAnswers: { "q-menu": "Yes" },
      scopeVersions: [{
        version: 1, createdAt: first.createdAt, label: "Approved scope",
        sourceText: sample.originalText, items: result.items, brief: result.brief,
        deliverables: [{ text: "Menu page", completed: true }],
        exclusions: "Online orders", notes: "Client provides photos",
      }],
    };
    updateSavedBrief(first.id, changes, storage);
    expect(loadSavedBrief(first.id, storage)).toMatchObject({
      ...changes, schemaVersion: 2, originalAnalysis: sample,
    });
    expect(loadSavedBrief(second.id, storage)?.scopeVersions).toEqual([]);
  });

  it("preserves legacy IDs and analysis without adopting global scope history", () => {
    const storage = createMemoryStorage();
    const savedAt = "2026-01-01T00:00:00.000Z";
    const legacy = JSON.stringify([{ id: "legacy-id", savedAt, title: "Bakery", result: sample }]);
    const globalKey = "briefready_scope_versions_v1";
    storage.setItem(key, legacy);
    storage.setItem(globalKey, JSON.stringify([{
      version: 1, createdAt: savedAt, label: "Unassigned",
      sourceText: sample.originalText, items: sample.items, brief: sample.brief, deliverables: [],
    }]));
    const globalHistory = storage.getItem(globalKey);
    expect(loadSavedBrief("legacy-id", storage)).toMatchObject({
      id: "legacy-id", savedAt, createdAt: savedAt, originalAnalysis: sample, result: sample,
      deliverableCompletion: [false], exclusions: "", notes: "", selectedAnswers: {}, scopeVersions: [],
    });
    expect(storage.getItem(key)).toBe(legacy);
    updateSavedBrief("legacy-id", { notes: "Updated" }, storage);
    expect(loadSavedBrief("legacy-id", storage)?.notes).toBe("Updated");
    expect(storage.getItem(globalKey)).toBe(globalHistory);
  });

  it("preserves malformed storage and skips invalid or unknown-version rows", () => {
    const storage = createMemoryStorage();
    storage.setItem(key, "{bad json");
    expect(loadSavedBriefs(storage)).toEqual([]);
    expect(() => saveBriefToHistory(sample, "Client", storage)).toThrow();
    expect(storage.getItem(key)).toBe("{bad json");

    const invalid = { id: "bad", savedAt: "yesterday", title: "Bad", result: {} };
    const future = { ...invalid, id: "future", schemaVersion: 99, result: sample };
    storage.setItem(key, JSON.stringify([invalid, future]));
    const [saved] = saveBriefToHistory(sample, "Client", storage);
    expect(loadSavedBriefs(storage)).toEqual([saved]);
    expect(JSON.parse(storage.getItem(key) ?? "[]")).toEqual(
      expect.arrayContaining([invalid, future])
    );
  });

  it("reports failed writes without changing persisted history", () => {
    const storage = createMemoryStorage();
    const [saved] = saveBriefToHistory(sample, "Client", storage);
    const before = storage.getItem(key);
    const failing = { ...storage, setItem: () => { throw new Error("Quota exceeded"); } };
    expect(() => saveBriefToHistory(sample, "Client", failing)).toThrow("Quota exceeded");
    expect(() => updateSavedBrief(saved.id, { notes: "Unsaved" }, failing)).toThrow("Quota exceeded");
    expect(() => saveBriefToHistory(sample, "Client", null)).toThrow("unavailable");
    expect(storage.getItem(key)).toBe(before);
  });

  it("saves editor rows with their completion flags through reorder, deletion and reopen", () => {
    const storage = createMemoryStorage();
    const [saved] = saveBriefToHistory(sample, "First", storage);
    const added = replaceDeliverables(saved, [
      { text: "Menu", completed: true }, { text: "Delete", completed: true },
      { text: "Menu", completed: false },
    ]);
    const rows = projectDeliverables(added);
    const edited = replaceDeliverables(added, [rows[2], rows[0]]);
    edited.result.brief.summary = "Manually agreed wording";
    const updated = withAuditItems({ ...edited, notes: "My note", exclusions: "Delivery" }, []);
    updateSavedBrief(saved.id, updated, storage);
    const reopened = loadSavedBrief(saved.id, storage)!;
    expect(projectDeliverables(reopened)).toEqual([rows[2], rows[0]]);
    expect(reopened.result.brief.summary).toBe("Manually agreed wording");
    expect(reopened).toMatchObject({ notes: "My note", exclusions: "Delivery", originalAnalysis: sample });
  });

  it("retries a failed first save with its edits and ID and preserves the source on reanalysis", () => {
    const storage = createMemoryStorage();
    const draft = { ...newProjectRecord(sample), notes: "Pending edit" };
    const failing = { ...storage, setItem: () => { throw new Error("Quota"); } };
    expect(() => insertProjectRecord(draft, failing)).toThrow("Quota");
    expect(loadSavedBriefs(storage)).toHaveLength(0);
    const [first] = insertProjectRecord(draft, storage);
    expect(first).toMatchObject({ id: draft.id, notes: draft.notes });
    const revised = newProjectRecord({ ...sample, originalText: "Revised request" });
    insertProjectRecord(revised, storage);
    updateSavedBrief(revised.id, { notes: "Separate revision" }, storage);
    expect(loadSavedBrief(first.id, storage)).toEqual(first);
  });

  it("maps old sent ordering and persists custom decisions without local approval or cross-project effects", () => {
    const storage = createMemoryStorage();
    const questions = ["First", "Second"].map((question, index) => ({
      id: String(index), decisionKey: String(index), question, priority: "high" as const,
      weight: 5, why: "Scope", options: ["Yes", "No"], relatedQuote: null,
    }));
    const project = newProjectRecord({ ...sample, questions });
    project.selectedAnswers = { "0": "Yes" };
    const sent = questionSnapshot(questions);
    project.sentQuestions = [sent];
    project.result.questions = [...questions].reverse();
    expect(unresolvedQuestions(project)).toHaveLength(2);
    const reply = {
      n: 1, questionId: sent.questions[0].id, question: sent.questions[0].question,
      answer: "Yes", source: "Client's email (pasted)" as const,
      date: "2026-12-14", replyQuote: "1a",
    };
    const applied = recordQuestionDecisions(project, [reply]);
    expect(applied.recorded).toBe(1);
    expect(applied.project.result.items).toEqual(project.result.items);
    expect(unresolvedQuestions(applied.project).map((q) => q.id)).toEqual(["1"]);
    const duplicate = recordQuestionDecisions(applied.project, [reply]);
    expect(duplicate.recorded).toBe(0);
    expect(duplicate.project).toBe(applied.project);
    expect(recordQuestionDecisions(applied.project, [{ ...reply, answer: "No" }]).conflicts).toBe(1);
    expect(recordQuestionDecisions(project, [{ ...reply, answer: "Not sure" }]).recorded).toBe(0);
    insertProjectRecord(applied.project, storage);
    const reopened = loadSavedBrief(project.id, storage)!;
    expect(reopened.sentQuestions[0]).toEqual(sent);
    expect(unresolvedQuestions(reopened)).toHaveLength(1);
    expect(unresolvedQuestions(newProjectRecord({ ...sample, questions }))).toHaveLength(2);
    expect(questionSnapshot(project.result.questions).ref).not.toBe(sent.ref);
  });

  it("appends reply notes idempotently while preserving distinct and manual notes", () => {
    const initial = "Manual note\nClient prefers morning calls";
    expect(appendDistinctReplyNotes(initial, ["Client prefers morning calls"])).toBe(initial);
    expect(appendDistinctReplyNotes(initial, ["Client prefers evening calls"])).toBe(
      "Manual note\nClient prefers morning calls\nClient prefers evening calls"
    );
  });

  it("persists reply evidence and audit offsets across save and reopen", () => {
    const storage = createMemoryStorage();
    const base = newProjectRecord(sample);
    const result = AuditResultSchema.parse({
      ...sample,
      items: [{ id: "reply", category: "constraint", status: "Confirmed by client reply",
        label: "Hosting assistance", quote: null, start: null, end: null, note: null,
        confidence: "high", why: "Confirmed by reply", answer: "Client manages hosting",
        source: "Client's WhatsApp reply (pasted)", date: "2026-12-14", replyQuote: "We will manage hosting." }],
    });
    const project = { ...base, result };
    insertProjectRecord(project, storage);
    const reopened = loadSavedBrief(project.id, storage)!;
    expect(reopened.result.items[0]).toMatchObject({ start: null, end: null,
      answer: "Client manages hosting", source: "Client's WhatsApp reply (pasted)",
      date: "2026-12-14", replyQuote: "We will manage hosting." });
  });

  it("persists theme and workspace settings safely", () => {
    const storage = createMemoryStorage();
    expect(loadStoredTheme(storage)).toBe("minimal");
    saveStoredTheme("dark", storage);
    expect(loadStoredTheme(storage)).toBe("dark");

    const updated = saveWorkspaceSettings(
      {
        displayName: "Aman",
        studioName: "Cybertron Studio",
        tierLabel: "Pro Tier",
        defaultOutputLanguage: "Hinglish",
        showSplashOnBoot: false,
      },
      storage
    );
    expect(updated.studioName).toBe("Cybertron Studio");
    expect(loadWorkspaceSettings(storage).defaultOutputLanguage).toBe(
      "Hinglish"
    );
  });
});
