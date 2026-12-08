import { runLiveGuide } from "../liveGuide";
import {
  clearSavedBriefs,
  deleteSavedBrief,
  loadContacts,
  loadSavedBriefs,
  loadStoredTheme,
  loadWorkspaceSettings,
  saveBriefToHistory,
  saveContact,
  saveStoredTheme,
  saveWorkspaceSettings,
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

  it("saves, deduplicates, deletes, and clears briefs and contacts in localStorage", () => {
    const storage = createMemoryStorage();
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

    const afterSave = saveBriefToHistory(sample, "Rohan Bakery", storage);
    expect(afterSave).toHaveLength(1);
    expect(afterSave[0].clientName).toBe("Rohan Bakery");
    expect(loadSavedBriefs(storage)).toHaveLength(1);

    const afterResave = saveBriefToHistory(sample, "Rohan Bakery", storage);
    expect(afterResave).toHaveLength(1);

    const afterDelete = deleteSavedBrief(afterResave[0].id, storage);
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

  it("persists theme and workspace settings safely", () => {
    const storage = createMemoryStorage();
    expect(loadStoredTheme(storage)).toBeNull();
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