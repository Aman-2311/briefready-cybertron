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
  projectType?: AuditResultProjectType;
  selectedAnswers?: Record<string, string>;
  clientName?: string;
}

type AuditResultProjectType =
  | "website"
  | "mobile_app"
  | "logo_branding"
  | "social_media"
  | "general";

const PROJECT_TYPE_LABEL: Record<AuditResultProjectType, string> = {
  website: "Website",
  mobile_app: "Mobile Application",
  logo_branding: "Logo & Branding",
  social_media: "Social Media Campaign",
  general: "General Project",
};

const PRIORITY_LABEL: Record<AuditQuestion["priority"], string> = {
  high: "HIGH PRIORITY",
  medium: "MEDIUM PRIORITY",
  low: "LOW PRIORITY",
};

const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"] as const;

type RGB = [number, number, number];

const PALETTE: {
  navy: RGB;
  blue: RGB;
  saffron: RGB;
  ink: RGB;
  secondary: RGB;
  muted: RGB;
  white: RGB;
  pageTint: RGB;
  blueTint: RGB;
  selectedBg: RGB;
  border: RGB;
  confirmedText: RGB;
  unclearText: RGB;
  missingText: RGB;
} = {
  navy: [10, 22, 40],
  blue: [30, 144, 255],
  saffron: [255, 102, 0],
  ink: [17, 24, 39],
  secondary: [55, 65, 81],
  muted: [107, 114, 128],
  white: [255, 255, 255],
  pageTint: [248, 250, 252],
  blueTint: [240, 247, 255],
  selectedBg: [235, 245, 255],
  border: [219, 226, 234],
  confirmedText: [21, 128, 61],
  unclearText: [146, 64, 14],
  missingText: [153, 27, 27],
};

function formatQuestionNumber(index: number): string {
  const num = index + 1;
  return num < 10 ? `0${num}` : `${num}`;
}

export function exportBriefToPdf(payload: PdfExportPayload): void {
  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // ~18mm margins (1pt = 1/72in, 25.4mm/in => 18mm ≈ 51pt)
  const marginX = 51;
  const headerBottomY = 86;
  const contentTopY = headerBottomY + 14;
  const footerTopY = pageHeight - 48;
  const contentWidth = pageWidth - marginX * 2;

  const generatedDate = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const projectTypeLabel = payload.projectType
    ? PROJECT_TYPE_LABEL[payload.projectType]
    : "Project Brief";

  let y = contentTopY;

  function drawRunningHeader() {
    doc.setFillColor(...PALETTE.white);
    doc.rect(0, 0, pageWidth, headerBottomY, "F");

    // Brand mark + wordmark on left
    doc.setFillColor(...PALETTE.navy);
    doc.roundedRect(marginX, 24, 22, 22, 4, 4, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(...PALETTE.white);
    doc.text("BR", marginX + 5.5, 38.5);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(...PALETTE.navy);
    doc.text("BriefReady", marginX + 29, 39.5);

    // Document title on right/aligned cleanly
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.setTextColor(...PALETTE.navy);
    doc.text("Verified Project Brief", pageWidth - marginX, 39.5, {
      align: "right",
    });

    // Subtle metadata line under header
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...PALETTE.muted);
    const leftMeta = payload.clientName?.trim()
      ? `Client: ${payload.clientName.trim()}  •  ${projectTypeLabel}`
      : `${projectTypeLabel} Brief`;
    doc.text(leftMeta, marginX, 61);

    const rightMeta = `${payload.detectedLanguage} -> ${payload.outputLanguage}  •  ${generatedDate}`;
    doc.text(rightMeta, pageWidth - marginX, 61, { align: "right" });

    // Thin accent separator below header
    doc.setDrawColor(...PALETTE.border);
    doc.setLineWidth(0.75);
    doc.line(marginX, 72, pageWidth - marginX, 72);

    doc.setDrawColor(...PALETTE.saffron);
    doc.setLineWidth(1.5);
    doc.line(marginX, 72, marginX + 64, 72);
  }

  function drawRunningFooter(pageNum: number, pageCount: number) {
    doc.setDrawColor(...PALETTE.border);
    doc.setLineWidth(0.75);
    doc.line(marginX, footerTopY, pageWidth - marginX, footerTopY);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...PALETTE.muted);
    doc.text(
      "BriefReady  •  Verified Project Brief",
      marginX,
      footerTopY + 15
    );
    doc.text(
      `Page ${pageNum} of ${pageCount}`,
      pageWidth - marginX,
      footerTopY + 15,
      { align: "right" }
    );
  }

  function startNewPage() {
    doc.addPage();
    drawRunningHeader();
    y = contentTopY;
  }

  function ensureSpace(heightNeeded: number) {
    if (y + heightNeeded > footerTopY - 8) {
      startNewPage();
    }
  }

  function measureWrapped(
    text: string,
    maxWidth: number,
    fontSize: number,
    style: "normal" | "bold" | "italic",
    lineHeight: number
  ): { lines: string[]; height: number } {
    doc.setFont("helvetica", style);
    doc.setFontSize(fontSize);
    const lines = doc.splitTextToSize(text, maxWidth) as string[];
    return {
      lines,
      height: Math.max(lineHeight, lines.length * lineHeight),
    };
  }

  function writeWrapped(
    text: string,
    opts: {
      x?: number;
      maxWidth?: number;
      fontSize?: number;
      style?: "normal" | "bold" | "italic";
      color?: RGB;
      lineHeight?: number;
      gapAfter?: number;
    } = {}
  ) {
    const x = opts.x ?? marginX;
    const maxW = opts.maxWidth ?? contentWidth;
    const fontSize = opts.fontSize ?? 10;
    const style = opts.style ?? "normal";
    const color = opts.color ?? PALETTE.ink;
    const lineH = opts.lineHeight ?? fontSize * 1.42;
    const gap = opts.gapAfter ?? 8;

    const { lines, height } = measureWrapped(text, maxW, fontSize, style, lineH);
    ensureSpace(height + gap);

    doc.setFont("helvetica", style);
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);

    let cursorY = y;
    for (const line of lines) {
      doc.text(line, x, cursorY);
      cursorY += lineH;
    }
    y = cursorY + gap;
  }

  function writeSectionHeading(title: string, badge?: string) {
    // Keep heading attached to at least ~36pt of following content
    ensureSpace(46);
    y += 10;

    doc.setFillColor(...PALETTE.blueTint);
    doc.roundedRect(marginX, y - 13, contentWidth, 24, 3, 3, "F");

    doc.setDrawColor(...PALETTE.blue);
    doc.setLineWidth(2);
    doc.line(marginX, y - 13, marginX, y + 11);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...PALETTE.navy);
    doc.text(title, marginX + 10, y + 3);

    if (badge) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(...PALETTE.secondary);
      doc.text(badge, pageWidth - marginX - 10, y + 3, { align: "right" });
    }

    y += 20;
  }

  // Initialize Page 1 header
  drawRunningHeader();

  // A. PROJECT OVERVIEW
  writeSectionHeading("Project Overview", projectTypeLabel);

  writeWrapped(payload.brief.summary || "Summary pending client confirmation.", {
    fontSize: 10,
    color: PALETTE.ink,
    gapAfter: 10,
  });

  const overviewRows: Array<[string, string]> = [
    ["Brief Title", `${projectTypeLabel} Brief`],
    ["Project Type", projectTypeLabel],
    ["Timeline", payload.brief.timeline || "To be confirmed"],
    ["Budget", payload.brief.budget || "To be confirmed"],
  ];

  for (const [label, val] of overviewRows) {
    ensureSpace(20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...PALETTE.secondary);
    doc.text(`${label}:`, marginX + 4, y);

    const valBox = measureWrapped(
      val,
      contentWidth - 104,
      9.5,
      "normal",
      13.5
    );
    ensureSpace(valBox.height + 6);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...PALETTE.ink);
    let vy = y;
    for (const line of valBox.lines) {
      doc.text(line, marginX + 100, vy);
      vy += 13.5;
    }
    y = vy + 5;
  }
  y += 6;

  // B. CONFIRMED DELIVERABLES
  const completedCount = payload.deliverables.filter((d) => d.completed).length;
  writeSectionHeading(
    "Confirmed Deliverables",
    `${completedCount} of ${payload.deliverables.length} completed`
  );

  if (payload.deliverables.length === 0) {
    writeWrapped("No confirmed deliverables listed yet.", {
      fontSize: 9.5,
      color: PALETTE.muted,
      gapAfter: 8,
    });
  } else {
    for (const item of payload.deliverables) {
      const m = measureWrapped(item.text, contentWidth - 28, 9.8, "normal", 14);
      const rowHeight = Math.max(20, m.height + 4);
      ensureSpace(rowHeight + 6);

      // Clean square checkbox
      doc.setDrawColor(...(item.completed ? PALETTE.blue : PALETTE.secondary));
      doc.setLineWidth(1);
      if (item.completed) {
        doc.setFillColor(...PALETTE.blue);
        doc.roundedRect(marginX + 4, y - 9, 11, 11, 2, 2, "FD");
        doc.setDrawColor(...PALETTE.white);
        doc.setLineWidth(1.4);
        doc.line(marginX + 6.8, y - 3.5, marginX + 9, y - 1.3);
        doc.line(marginX + 9, y - 1.3, marginX + 12.6, y - 6.2);
      } else {
        doc.setFillColor(...PALETTE.white);
        doc.roundedRect(marginX + 4, y - 9, 11, 11, 2, 2, "FD");
      }

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.8);
      doc.setTextColor(...(item.completed ? PALETTE.muted : PALETTE.ink));
      let dy = y;
      for (const line of m.lines) {
        doc.text(line, marginX + 22, dy);
        dy += 14;
      }

      if (item.completed) {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(8);
        doc.setTextColor(...PALETTE.confirmedText);
        doc.text("(Completed)", pageWidth - marginX - 4, y, {
          align: "right",
        });
      }

      y = Math.max(dy, y + 14) + 6;
    }
    y += 4;
  }

  // C. RESPONSIBILITIES, EXCLUSIONS AND NOTES
  const responsibilities =
    payload.brief.clientResponsibilities &&
    payload.brief.clientResponsibilities.length > 0
      ? payload.brief.clientResponsibilities
      : ["Pending client confirmation"];

  const exclusionsList = payload.exclusions
    .split(/\r?\n|;/)
    .map((s) => s.trim())
    .filter(Boolean);

  writeSectionHeading("Responsibilities, Exclusions & Notes");

  writeWrapped("Client Responsibilities", {
    fontSize: 10,
    style: "bold",
    color: PALETTE.navy,
    gapAfter: 4,
  });
  for (const resp of responsibilities) {
    const isPending = resp.toLowerCase().includes("to be confirmed") || resp.toLowerCase().includes("pending");
    writeWrapped(`•  ${resp}`, {
      x: marginX + 8,
      maxWidth: contentWidth - 8,
      fontSize: 9.5,
      style: isPending ? "italic" : "normal",
      color: isPending ? PALETTE.muted : PALETTE.ink,
      gapAfter: 5,
    });
  }

  if (exclusionsList.length > 0) {
    y += 4;
    writeWrapped("Out of Scope / Exclusions", {
      fontSize: 10,
      style: "bold",
      color: PALETTE.navy,
      gapAfter: 4,
    });
    for (const excl of exclusionsList) {
      writeWrapped(`•  ${excl}`, {
        x: marginX + 8,
        maxWidth: contentWidth - 8,
        fontSize: 9.5,
        color: PALETTE.secondary,
        gapAfter: 5,
      });
    }
  }

  if (payload.notes.trim()) {
    y += 4;
    writeWrapped("Freelancer / Team Notes", {
      fontSize: 10,
      style: "bold",
      color: PALETTE.navy,
      gapAfter: 4,
    });
    writeWrapped(payload.notes.trim(), {
      x: marginX + 8,
      maxWidth: contentWidth - 8,
      fontSize: 9.5,
      color: PALETTE.secondary,
      gapAfter: 8,
    });
  }

  // D. PRIORITIZED CLIENT QUESTIONS & SELECTED ANSWERS
  const answers = payload.selectedAnswers ?? {};
  writeSectionHeading(
    "Prioritized Client Questions",
    `${payload.questions.length} question${payload.questions.length === 1 ? "" : "s"}`
  );

  if (payload.questions.length === 0) {
    writeWrapped("No follow-up questions generated.", {
      fontSize: 9.5,
      color: PALETTE.muted,
      gapAfter: 8,
    });
  } else {
    payload.questions.forEach((q, idx) => {
      const qNum = formatQuestionNumber(idx);
      const selected = answers[q.id];
      const options = Array.isArray(q.options) ? q.options : [];
      const hasOptions = options.length > 0;

      // Estimate card height so we keep question + options + selection together on one page
      const qTitleMeas = measureWrapped(
        q.question,
        contentWidth - 28,
        10.8,
        "bold",
        15
      );
      let estimatedHeight = 22 + qTitleMeas.height + 14;

      const measuredOptions = options.map((opt, optIdx) => {
        const letter = OPTION_LETTERS[optIdx] ?? `${optIdx + 1}`;
        const labelText = `${letter}. ${opt}`;
        const m = measureWrapped(
          labelText,
          contentWidth - 54,
          9.8,
          selected === opt ? "bold" : "normal",
          13.5
        );
        estimatedHeight += m.height + 10;
        return { opt, letter, labelText, m };
      });

      if (selected) {
        const selMeas = measureWrapped(
          selected,
          contentWidth - 42,
          10,
          "bold",
          14
        );
        estimatedHeight += selMeas.height + 28;
      } else if (!hasOptions) {
        estimatedHeight += 24;
      }

      const maxBlockHeight = footerTopY - contentTopY - 12;
      if (estimatedHeight <= maxBlockHeight) {
        ensureSpace(estimatedHeight + 14);
      } else {
        ensureSpace(44);
      }

      const cardTop = y;
      const cardHeight =
        estimatedHeight <= maxBlockHeight ? estimatedHeight : undefined;

      if (cardHeight !== undefined) {
        doc.setFillColor(...PALETTE.white);
        doc.setDrawColor(...PALETTE.border);
        doc.setLineWidth(0.75);
        doc.roundedRect(marginX, cardTop, contentWidth, cardHeight, 5, 5, "FD");
      }

      let curY = cardTop + 14;

      // QUESTION 01 + priority indicator
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(...PALETTE.blue);
      doc.text(`QUESTION ${qNum}`, marginX + 14, curY);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...PALETTE.muted);
      doc.text(
        PRIORITY_LABEL[q.priority],
        pageWidth - marginX - 14,
        curY,
        { align: "right" }
      );

      curY += 15;

      // Question text (bold, clear)
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.8);
      doc.setTextColor(...PALETTE.navy);
      for (const line of qTitleMeas.lines) {
        if (cardHeight === undefined && curY + 15 > footerTopY - 8) {
          startNewPage();
          curY = y;
          doc.setFont("helvetica", "bold");
          doc.setFontSize(10.8);
          doc.setTextColor(...PALETTE.navy);
        }
        doc.text(line, marginX + 14, curY);
        curY += 15;
      }
      curY += 6;

      // OPTIONS label & vertical list
      if (hasOptions) {
        if (cardHeight === undefined && curY + 18 > footerTopY - 8) {
          startNewPage();
          curY = y;
        }
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(...PALETTE.muted);
        doc.text("OPTIONS", marginX + 14, curY);
        curY += 12;

        for (const item of measuredOptions) {
          const isChosen = selected === item.opt;
          const rowH = item.m.height + 6;

          if (cardHeight === undefined && curY + rowH + 6 > footerTopY - 8) {
            startNewPage();
            curY = y;
          }

          if (isChosen) {
            doc.setFillColor(...PALETTE.selectedBg);
            doc.setDrawColor(...PALETTE.blue);
            doc.setLineWidth(1.2);
            doc.roundedRect(
              marginX + 12,
              curY - 10,
              contentWidth - 24,
              rowH + 2,
              4,
              4,
              "FD"
            );
          }

          // Radio / checkmark glyph (grayscale-safe: distinct symbol + bold text + border)
          doc.setFont("helvetica", "bold");
          doc.setFontSize(9.5);
          doc.setTextColor(...(isChosen ? PALETTE.blue : PALETTE.muted));
          doc.text(isChosen ? "[✓]" : "( )", marginX + 20, curY);

          doc.setFont("helvetica", isChosen ? "bold" : "normal");
          doc.setFontSize(9.8);
          doc.setTextColor(...(isChosen ? PALETTE.navy : PALETTE.ink));
          let oy = curY;
          for (const line of item.m.lines) {
            doc.text(line, marginX + 42, oy);
            oy += 13.5;
          }

          curY = oy + 8;
        }
      } else {
        doc.setFont("helvetica", "italic");
        doc.setFontSize(9);
        doc.setTextColor(...PALETTE.muted);
        doc.text("Open-ended question (no preset options).", marginX + 14, curY);
        curY += 16;
      }

      // SELECTED ANSWER callout
      if (selected) {
        curY += 4;
        const selMeas = measureWrapped(
          selected,
          contentWidth - 40,
          10,
          "bold",
          14
        );
        const boxH = selMeas.height + 20;

        if (cardHeight === undefined && curY + boxH > footerTopY - 8) {
          startNewPage();
          curY = y;
        }

        doc.setFillColor(...PALETTE.blueTint);
        doc.setDrawColor(...PALETTE.blue);
        doc.setLineWidth(0.9);
        doc.roundedRect(
          marginX + 14,
          curY - 8,
          contentWidth - 28,
          boxH,
          4,
          4,
          "FD"
        );

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(...PALETTE.blue);
        doc.text("SELECTED ANSWER", marginX + 22, curY + 2);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);
        doc.setTextColor(...PALETTE.navy);
        let sy = curY + 15;
        for (const line of selMeas.lines) {
          doc.text(`✓  ${line}`, marginX + 22, sy);
          sy += 14;
        }
        curY = sy + 6;
      }

      y = (cardHeight !== undefined ? cardTop + cardHeight : curY) + 14;
    });
  }

  // E. AUDIT SUMMARY
  if (payload.items.length > 0) {
    const confirmedItems = payload.items.filter(
      (i) => i.status === "Confirmed" || i.category === "context"
    );
    const unclearItems = payload.items.filter((i) => i.status === "Unclear");
    const missingItems = payload.items.filter((i) => i.status === "Missing");

    writeSectionHeading(
      "Audit Summary",
      `${confirmedItems.length} confirmed • ${unclearItems.length} unclear • ${missingItems.length} missing`
    );

    for (const item of payload.items) {
      const statusTag =
        item.status === "Confirmed"
          ? "[CONFIRMED]"
          : item.status === "Unclear"
            ? "[UNCLEAR]"
            : "[MISSING]";

      const statusColor: RGB =
        item.status === "Confirmed"
          ? PALETTE.confirmedText
          : item.status === "Unclear"
            ? PALETTE.unclearText
            : PALETTE.missingText;

      const summaryLine = item.quote
        ? `${statusTag} ${item.label} — Quote: "${item.quote}"`
        : `${statusTag} ${item.label} — ${item.why}`;

      writeWrapped(summaryLine, {
        x: marginX + 6,
        maxWidth: contentWidth - 6,
        fontSize: 9.2,
        color: statusColor,
        lineHeight: 13,
        gapAfter: 6,
      });
    }
    y += 4;
  }

  // F. ORIGINAL CLIENT REQUEST
  if (payload.originalText.trim()) {
    writeSectionHeading("Original Client Request");

    const origMeas = measureWrapped(
      payload.originalText.trim(),
      contentWidth - 28,
      9.5,
      "normal",
      14
    );
    const boxH = origMeas.height + 20;
    ensureSpace(Math.min(boxH, 120) + 12);

    doc.setFillColor(...PALETTE.pageTint);
    doc.setDrawColor(...PALETTE.border);
    doc.setLineWidth(0.75);
    doc.roundedRect(marginX, y - 6, contentWidth, boxH, 4, 4, "FD");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...PALETTE.secondary);
    let oy = y + 8;
    for (const line of origMeas.lines) {
      if (oy + 14 > footerTopY - 8) {
        startNewPage();
        oy = y + 6;
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        doc.setTextColor(...PALETTE.secondary);
      }
      doc.text(line, marginX + 14, oy);
      oy += 14;
    }
    y = oy + 12;
  }

  // Add accurate "Page X of Y" footers across all generated pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    drawRunningFooter(p, totalPages);
  }

  doc.save("briefready-project-brief.pdf");
}

export interface AgreedBriefReply {
  decision: string;
  answer: string;
  source: string;
  date: string;
  quote: string;
}

export interface AgreedBriefPdfInput {
  projectTitle: string;
  date: string;
  version: string;
  agreedWithClient: AgreedBriefReply[];
  confirmedFromOriginal: Array<{ label: string; quote: string }>;
  stillToBeConfirmed: string[];
}

export function hasNonLatinText(value: string): boolean {
  return /[^\u0000-\u024F\u1E00-\u1EFF\u2000-\u206F\u20A0-\u20CF\u2100-\u214F\s]/u.test(
    value
  );
}

export function sanitizeForLatinPdf(value: string): {
  safeText: string;
  containsNonLatin: boolean;
} {
  const containsNonLatin = hasNonLatinText(value);
  return {
    safeText: containsNonLatin
      ? "[Non-Latin script - view in BriefReady app]"
      : value,
    containsNonLatin,
  };
}

function writeAgreedText(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  width: number,
  fontSize = 10
): { y: number; containsNonLatin: boolean } {
  const safe = sanitizeForLatinPdf(text);
  doc.setFontSize(fontSize);
  const lines = doc.splitTextToSize(safe.safeText, width) as string[];
  doc.text(lines, x, y);
  return { y: y + lines.length * (fontSize + 4), containsNonLatin: safe.containsNonLatin };
}

export function buildAgreedBriefPdfDoc(input: AgreedBriefPdfInput): {
  doc: jsPDF;
  containsNonLatinNotice: boolean;
} {
  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "portrait" });
  const margin = 48;
  const width = doc.internal.pageSize.getWidth() - margin * 2;
  let y = 54;
  let containsNonLatinNotice = false;

  const addSection = (title: string) => {
    if (y > 760) {
      doc.addPage();
      y = 54;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text(title, margin, y);
    y += 22;
  };

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("Agreed Brief", margin, y);
  y += 26;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(`${input.projectTitle} • ${input.date} • ${input.version}`, margin, y);
  y += 30;

  addSection("Agreed with client");
  for (const item of input.agreedWithClient) {
    const result = writeAgreedText(doc, `${item.decision}: ${item.answer}`, margin, y, width);
    containsNonLatinNotice ||= result.containsNonLatin;
    y = result.y;
    const metadata = writeAgreedText(doc, `Source: ${item.source} | Date: ${item.date}`, margin + 12, y, width - 12, 9);
    containsNonLatinNotice ||= metadata.containsNonLatin;
    y = metadata.y + 2;
    const quote = writeAgreedText(doc, `Quote: “${item.quote}”`, margin + 12, y, width - 12, 9);
    containsNonLatinNotice ||= quote.containsNonLatin;
    y = quote.y + 10;
  }

  addSection("Confirmed from original request");
  for (const item of input.confirmedFromOriginal) {
    const result = writeAgreedText(doc, `• ${item.label}`, margin, y, width);
    containsNonLatinNotice ||= result.containsNonLatin;
    y = result.y;
    const quote = writeAgreedText(doc, `Quote: “${item.quote}”`, margin + 12, y, width - 12, 9);
    containsNonLatinNotice ||= quote.containsNonLatin;
    y = quote.y + 10;
  }

  addSection("Still to be confirmed");
  for (const item of input.stillToBeConfirmed) {
    const result = writeAgreedText(doc, `• ${item}`, margin, y, width);
    containsNonLatinNotice ||= result.containsNonLatin;
    y = result.y + 4;
  }

  if (containsNonLatinNotice) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    doc.text(
      "Some non-Latin text is shown as a placeholder. View the original in BriefReady app.",
      margin,
      Math.min(y + 18, 790)
    );
  }

  return { doc, containsNonLatinNotice };
}

export function exportAgreedBriefToPdf(input: AgreedBriefPdfInput): void {
  const { doc } = buildAgreedBriefPdfDoc(input);
  doc.save("briefready-agreed-brief.pdf");
}
