
import { describe, expect, it } from "vitest";
import {
  deriveExclusions,
  isExplicitExclusion,
} from "../exclusions";
import { buildBriefDraft } from "../brief";
import type { AuditItem } from "../schema";

function makeItem(
  patch: Partial<AuditItem>
): AuditItem {
  return {
    id: "test-item",
    category: "constraint",
    status: "Confirmed",
    label: "Payment integration",
    quote: "No online payments in V1",
    start: null,
    end: null,
    note: null,
    confidence: "high",
    why: "Explicit client requirement",
    ...patch,
  };
}

describe("Scope exclusions", () => {
  it("preserves explicit client exclusions", () => {
    expect(
      deriveExclusions([makeItem({})])
    ).toBe("No online payments in V1");
  });

  it("does not treat unconfirmed items as exclusions", () => {
    expect(
      deriveExclusions([
        makeItem({ status: "Unclear" }),
      ])
    ).toBe("");
  });

  it("does not invent exclusions from missing evidence", () => {
    expect(
      deriveExclusions([
        makeItem({ quote: null }),
      ])
    ).toBe("");
  });

  it("does not confuse quantity limits with exclusions", () => {
    expect(
      isExplicitExclusion(
        makeItem({
          quote: "No more than five pages",
        })
      )
    ).toBe(false);
  });

  it("deduplicates identical exclusions", () => {
    expect(
      deriveExclusions([
        makeItem({ id: "1" }),
        makeItem({ id: "2" }),
      ])
    ).toBe("No online payments in V1");
  });

  it("keeps exclusions out of confirmed deliverables", () => {
    const brief = buildBriefDraft("website", [
      makeItem({
        category: "feature",
        label: "No online payments",
      }),
      makeItem({
        id: "booking",
        category: "feature",
        label: "WhatsApp booking",
        quote: "Include WhatsApp booking",
      }),
    ]);

    expect(brief.confirmedDeliverables).toEqual([
      "WhatsApp booking",
    ]);
  });

  it("recognizes features explicitly outside scope", () => {
    expect(
      isExplicitExclusion(
        makeItem({
          quote: "Online payments are out of scope",
        })
      )
    ).toBe(true);
  });

  it("does not automatically classify mixed statements", () => {
    expect(
      isExplicitExclusion(
        makeItem({
          quote:
            "No online payments, but include WhatsApp booking",
        })
      )
    ).toBe(false);
  });
});
