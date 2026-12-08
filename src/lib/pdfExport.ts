import { jsPDF } from "jspdf";
import type { AuditItem, AuditQuestion, BriefDraft } from "./schema";

export interface DeliverableEntry {
  text: string;
  completed: boolean;
}

export interface PdfExportPayload {
  brief: BriefDraft;
  deliverables: DeliverableEntry[];
  questions: AuditQuestion[];
  items: AuditItem[];
  originalText: string;
  exclusions: string;
  notes: string;
  detectedLanguage: string;
  outputLanguage: string;
  selectedAnswers?: Record<string, string>;
  clientName?: string;
}

// Brand RGB colors (Navy #203D63, Orange #E9A06A, Light Blue #E5EDF5)
const NAVY: [number, number, number] = [32, 61, 99];
const ORANGE: [number, number, number] = [233, 160, 106];
const LIGHT_BLUE: [number, number, number] = [229, 237, 245];
const DARK_TEXT: [number, number, number] = [28, 37, 50];
const MUTED_TEXT: [number, number, number] = [95, 108, 125];

/**
 * Generates and downloads a formatted PDF directly from the user's CURRENT edited brief,
 * checked deliverables, and edited questions (never the stale initial draft).
 */
export function exportBriefToPdf(payload: PdfExportPayload): void {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  function ensureSpace(neededHeight: number) {
    if (y + neededHeight > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  }

  function addSectionHeader(title: string) {
    ensureSpace(34);
    y += 8;
    doc.setFillColor(...LIGHT_BLUE);
    doc.roundedRect(margin, y, contentWidth, 22, 3, 3, "F");
    doc.setFillColor(...NAVY);
    doc.rect(margin, y, 4, 22, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(...NAVY);
    doc.text(title.toUpperCase(), margin + 12, y + 14.5);
    y += 30;
  }

  function addWrappedText(
    text: string,
    options?: {
      bold?: boolean;
      size?: number;
      color?: [number, number, number];
      indent?: number;
    }
  ) {
    const size = options?.size ?? 9.5;
    const indent = options?.indent ?? 0;
    doc.setFont("helvetica", options?.bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...(options?.color ?? DARK_TEXT));

    const lines = doc.splitTextToSize(text, contentWidth - indent) as string[];
    const lineHeight = size * 1.4;

    for (const line of lines) {
      ensureSpace(lineHeight + 4);
      doc.text(line, margin + indent, y);
      y += lineHeight;
    }
  }

  // --- Header Banner ---
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 74, "F");
  doc.setFillColor(...ORANGE);
  doc.rect(0, 74, pageWidth, 4, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text("BriefReady — Verified Project Brief", margin, 34);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(229, 237, 245);
  const dateStamp = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const clientLabel = payload.clientName?.trim()
    ? `  |  Client: ${payload.clientName.trim()}`
    : "";
  doc.text(
    `Project Type: ${payload.brief.projectType}  |  Input: ${payload.detectedLanguage}  |  Output: ${payload.outputLanguage}  |  Generated: ${dateStamp}${clientLabel}`,
    margin,
    54
  );

  y = 98;

  // --- 1. Overview, Timeline & Budget ---
  addSectionHeader("1. Project Overview");
  addWrappedText(payload.brief.summary || "To be confirmed");
  y += 6;
  addWrappedText(`Timeline: ${payload.brief.timeline || "To be confirmed"}`, {
    bold: true,
    color: NAVY,
  });
  addWrappedText(`Budget: ${payload.brief.budget || "To be confirmed"}`, {
    bold: true,
    color: NAVY,
  });

  // --- 2. Confirmed Deliverables Checklist ---
  const doneCount = payload.deliverables.filter((d) => d.completed).length;
  addSectionHeader(
    `2. Confirmed Deliverables Checklist (${doneCount}/${payload.deliverables.length} Complete)`
  );
  if (payload.deliverables.length === 0) {
    addWrappedText("To be confirmed — no explicit deliverables confirmed yet.", {
      color: MUTED_TEXT,
    });
  } else {
    payload.deliverables.forEach((item) => {
      const box = item.completed ? "[x]" : "[ ]";
      addWrappedText(`${box} ${item.text}`, { indent: 6 });
      y += 2;
    });
  }

  // --- 3. Client Responsibilities, Exclusions & Notes ---
  addSectionHeader("3. Responsibilities, Exclusions & Notes");
  addWrappedText("Client Responsibilities:", { bold: true, color: NAVY });
  if (payload.brief.clientResponsibilities.length === 0) {
    addWrappedText("- To be confirmed", { indent: 8, color: MUTED_TEXT });
  } else {
    payload.brief.clientResponsibilities.forEach((resp) => {
      addWrappedText(`- ${resp}`, { indent: 8 });
    });
  }

  if (payload.exclusions.trim()) {
    y += 6;
    addWrappedText("Out of Scope / Exclusions:", { bold: true, color: NAVY });
    addWrappedText(payload.exclusions.trim(), { indent: 8 });
  }

  if (payload.notes.trim()) {
    y += 6;
    addWrappedText("Freelancer Notes:", { bold: true, color: NAVY });
    addWrappedText(payload.notes.trim(), { indent: 8 });
  }

  // --- 4. Prioritized Questions for the Client ---
  addSectionHeader(`4. Prioritized Client Questions (${payload.questions.length})`);
  if (payload.questions.length === 0) {
    addWrappedText("No open questions remaining.", { color: MUTED_TEXT });
  } else {
    const answers = payload.selectedAnswers ?? {};
    payload.questions.forEach((q, idx) => {
      addWrappedText(
        `${idx + 1}. [${q.priority.toUpperCase()}] ${q.question}`,
        { bold: true }
      );
      const chosen = answers[q.id];
      if (chosen) {
        addWrappedText(`Selected answer: ${chosen}`, {
          size: 8.5,
          color: NAVY,
          indent: 14,
        });
      } else if (q.options.length > 0) {
        addWrappedText(`Options: ${q.options.join(" / ")}`, {
          size: 8.5,
          color: MUTED_TEXT,
          indent: 14,
        });
      }
      y += 4;
    });
  }

  // --- 5. Verified Evidence & Audit Breakdown ---
  const confirmedCount = payload.items.filter((i) => i.status === "Confirmed").length;
  const unclearCount = payload.items.filter((i) => i.status === "Unclear").length;
  const missingCount = payload.items.filter((i) => i.status === "Missing").length;

  addSectionHeader(
    `5. Audit Summary (${confirmedCount} Confirmed | ${unclearCount} Unclear | ${missingCount} Missing)`
  );
  const evidencedItems = payload.items.filter((i) => i.quote !== null);
  if (evidencedItems.length === 0) {
    addWrappedText("No verified quotes recorded.", { color: MUTED_TEXT });
  } else {
    evidencedItems.forEach((item) => {
      addWrappedText(
        `[${item.status.toUpperCase()}] ${item.label} — Evidence: "${item.quote}"`,
        { size: 8.5, indent: 6 }
      );
      y += 2;
    });
  }

  // --- 6. Original Client Request ---
  addSectionHeader("6. Original Client Request (Unmodified)");
  addWrappedText(payload.originalText, { size: 8.5, color: MUTED_TEXT });

  // Footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED_TEXT);
    doc.text(
      `BriefReady — Quote-Verified Scope Audit  |  Page ${p} of ${totalPages}`,
      margin,
      pageHeight - 20
    );
  }

  const slug = payload.brief.projectType
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  doc.save(`briefready-${slug || "project"}-brief.pdf`);
}
