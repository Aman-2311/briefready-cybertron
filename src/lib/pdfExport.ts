import { jsPDF } from "jspdf";
import type { AuditItem, AuditQuestion, BriefDraft } from "./schema";

/**
 * BriefReady PDF renderer
 *
 * Drop-in replacement for the current PDF module. It keeps the existing
 * exported builder/export function names and input interfaces while using a
 * shared, document-oriented layout for both PDF types.
 *
 * Design tokens should be kept in sync with the BriefReady web app.
 */

export interface BriefQuestionForPdf {
  number?: number;
  question: string;
  options?: string[];
  chosenAnswer?: string;
  priority?: string;
}

export interface StandardBriefPdfInput {
  projectTitle: string;
  date: string;
  version?: string;
  clientName?: string;
  projectType?: string;
  overviewSummary?: string;
  metadata?: Array<{ label: string; value: string }>;
  confirmedDeliverables?: string[];
  scopeTerms?: string[];
  confirmedClientDecisions?: Array<{ decision: string; answer: string; source?: string; date?: string; quote?: string }>;
  responsibilitiesAndNotes?: string[];
  questions?: BriefQuestionForPdf[];
}

export interface DeliverableEntry {
  text: string;
  completed: boolean;
}

export interface LegacyBriefPdfInput {
  version?: string;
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
  scopeTerms?: string[];
  confirmedClientDecisions?: Array<{ decision: string; answer: string; source?: string; date?: string; quote?: string }>;
}

export interface AgreedClientDecision {
  decision: string;
  answer: string;
  source: string;
  date: string;
  quote?: string;
}

export interface ConfirmedOriginalItem {
  label: string;
  quote: string;
}

export interface AgreedBriefPdfInput {
  projectTitle: string;
  date: string;
  version: string;
  agreedWithClient?: AgreedClientDecision[];
  scopeApprovals?: AgreedClientDecision[];
  scopeTerms?: string[];
  confirmedClientDecisions?: AgreedClientDecision[];
  confirmedFromOriginal: ConfirmedOriginalItem[];
  stillToBeConfirmed: string[];
  questions?: BriefQuestionForPdf[];
  exclusions?: string;
  budget?: string;
}

type RGB = [number, number, number];
type FontStyle = "normal" | "bold" | "italic" | "bolditalic";

/**
 * Replace these values with the exact CSS variables / design tokens used by
 * the BriefReady website. The defaults follow the navy + blue + warm accent
 * visible in the current product screenshots.
 */
const PDF_THEME = {
  navy: [18, 38, 63] as RGB,
  blue: [43, 130, 219] as RGB,
  blueDark: [31, 91, 153] as RGB,
  bluePale: [239, 246, 253] as RGB,
  bluePale2: [247, 250, 254] as RGB,
  accent: [238, 158, 67] as RGB,
  ink: [34, 45, 58] as RGB,
  muted: [104, 116, 130] as RGB,
  mutedDark: [76, 89, 103] as RGB,
  border: [218, 225, 232] as RGB,
  borderLight: [232, 237, 242] as RGB,
  white: [255, 255, 255] as RGB,
  success: [35, 115, 89] as RGB,
  successPale: [239, 248, 244] as RGB,
  warning: [150, 101, 37] as RGB,
  warningPale: [255, 249, 238] as RGB,
};

const PAGE = {
  marginX: 48,
  contentTop: 94,
  contentBottom: 780,
  footerLineY: 792,
  footerTextY: 807,
};

const FONT = {
  body: "helvetica",
  regular: "normal" as FontStyle,
  medium: "bold" as FontStyle,
  bold: "bold" as FontStyle,
  italic: "italic" as FontStyle,
};

const NON_LATIN_REGEX = /[^\u0000-\u00FF]/u;

export function hasNonLatinText(text: string): boolean {
  return NON_LATIN_REGEX.test(normalizeTypography(text));
}

/**
 * Kept for backward compatibility with any existing imports.
 * This function no longer replaces whole text segments with placeholders.
 * Built-in jsPDF fonts still have limited Unicode coverage; see the note at
 * the end of this file for Hindi/Marathi and other complex-script support.
 */
export function sanitizeForLatinPdf(text: string): {
  safeText: string;
  hadNonLatin: boolean;
} {
  const hadNonLatin = hasNonLatinText(text);
  return {
    safeText: hadNonLatin
      ? "[Non-Latin script - view in BriefReady app]"
      : normalizeTypography(text),
    hadNonLatin,
  };
}

function normalizeTypography(value: string): string {
  return String(value ?? "")
    .normalize("NFC")
    .replace(/\u20B9\s*/g, "INR ")
    .replace(/\u00A0/g, " ")
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/[\t ]+/g, " ")
    .trim();
}

function cleanFileName(value: string): string {
  return normalizeTypography(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function optionTextWithoutPrefix(value: string): string {
  return normalizeTypography(value)
    .replace(/^\s*(?:(?:option|answer)\s+)?[a-z]\s*[).:\-]\s*/i, "")
    .replace(/^\s*(?:option|answer)\s+[a-z]\s*/i, "")
    .replace(/^\s*\d{1,2}\s*[).:]\s*/, "")
    .trim();
}

function normalizeForMatch(value: string): string {
  return optionTextWithoutPrefix(value)
    .toLocaleLowerCase()
    .replace(/[\s.,;:!?()[\]{}"'`-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function findSelectedOptionIndex(
  options: string[],
  chosenAnswer?: string
): number {
  if (!chosenAnswer?.trim()) return -1;

  const answer = normalizeTypography(chosenAnswer);
  const onlyLetterMatch = answer.match(/^(?:option\s*)?([a-z])$/i);
  if (onlyLetterMatch) {
    const index = onlyLetterMatch[1].toUpperCase().charCodeAt(0) - 65;
    if (index >= 0 && index < options.length) return index;
  }
  const letterMatch = answer.match(/^(?:option\s*)?([a-z])(?:\s*[).:\-]|\s|$)/i);
  if (letterMatch) {
    const letterIndex = letterMatch[1].toUpperCase().charCodeAt(0) - 65;
    if (letterIndex >= 0 && letterIndex < options.length) {
      const remainder = optionTextWithoutPrefix(answer).toLowerCase();
      const option = normalizeForMatch(options[letterIndex]);
      if (!remainder || option === remainder || option.includes(remainder)) {
        return letterIndex;
      }
    }
  }

  const wanted = normalizeForMatch(answer);
  if (!wanted) return -1;

  const exactIndex = options.findIndex(
    (option) => normalizeForMatch(option) === wanted
  );
  if (exactIndex >= 0) return exactIndex;

  // Some upstream answers contain the option letter followed by the option text.
  const stripped = normalizeForMatch(optionTextWithoutPrefix(answer));
  return options.findIndex((option) => {
    const candidate = normalizeForMatch(option);
    return candidate === stripped || (stripped.length > 12 && candidate.includes(stripped));
  });
}

interface WrappedText {
  lines: string[];
  height: number;
  lineHeight: number;
}

interface QuestionLayout {
  questionLines: WrappedText;
  optionLines: WrappedText[];
  selectedIndex: number;
  customAnswer: WrappedText | null;
  totalHeight: number;
}

class WordStylePdfBuilder {
  public readonly doc: jsPDF;
  private readonly pageWidth: number;
  private readonly pageHeight: number;
  private readonly contentWidth: number;
  private y = PAGE.contentTop;
  private headerLabel = "PROJECT BRIEF";
  private footerText = "Generated by BriefReady";
  public containsNonLatinNotice = false;

  constructor(headerLabel: string) {
    this.doc = new jsPDF({
      orientation: "portrait",
      unit: "pt",
      format: "a4",
      compress: true,
    });
    this.pageWidth = this.doc.internal.pageSize.getWidth();
    this.pageHeight = this.doc.internal.pageSize.getHeight();
    this.contentWidth = this.pageWidth - PAGE.marginX * 2;
    this.headerLabel = headerLabel.toUpperCase();
    this.doc.setProperties({
      creator: "BriefReady",
      author: "BriefReady",
      subject: "Verified project brief",
    });
  }

  private get bottomY(): number {
    return Math.min(PAGE.contentBottom, this.pageHeight - 60);
  }

  private clean(value: string): string {
    const text = normalizeTypography(value);

    if (!hasNonLatinText(text)) {
      return text;
    }

    this.containsNonLatinNotice = true;

    return text.replace(/[^\u0000-\u00FF]+/gu, "[Unicode text]");
  }

  private setFont(style: FontStyle, size: number): void {
    this.doc.setFont(FONT.body, style);
    this.doc.setFontSize(size);
  }

  private wrapText(
    text: string,
    width: number,
    size: number,
    style: FontStyle = FONT.regular,
    lineHeightMultiplier = 1.38
  ): WrappedText {
    this.setFont(style, size);
    const cleaned = this.clean(text);
    const lines = (this.doc.splitTextToSize(cleaned || " ", width) as string[]) || [" "];
    const lineHeight = size * lineHeightMultiplier;
    return {
      lines: lines.length ? lines : [" "],
      height: Math.max(1, lines.length) * lineHeight,
      lineHeight,
    };
  }

  private startNewPage(): void {
    this.doc.addPage();
    this.y = PAGE.contentTop;
  }

  private ensureSpace(height: number): void {
    const availableHeight = this.bottomY - PAGE.contentTop;
    if (height <= availableHeight && this.y + height > this.bottomY) {
      this.startNewPage();
    } else if (this.y >= this.bottomY - 1) {
      this.startNewPage();
    }
  }

  private drawText(
    text: string,
    x: number,
    baselineY: number,
    size: number,
    style: FontStyle,
    color: RGB,
    options?: { align?: "left" | "center" | "right" }
  ): void {
    this.setFont(style, size);
    this.doc.setTextColor(...color);
    this.doc.text(this.clean(text), x, baselineY, options);
  }

  private drawWrappedLines(
    lines: string[],
    x: number,
    size: number,
    style: FontStyle,
    color: RGB,
    lineHeight: number,
    firstBaselineOffset = 0
  ): void {
    let offset = 0;
    let firstChunk = true;

    while (offset < lines.length) {
      const available = this.bottomY - this.y;
      const baselineOffset = firstChunk ? firstBaselineOffset : 0;
      const maxLines = Math.floor((available - baselineOffset) / lineHeight);

      if (maxLines < 1) {
        this.startNewPage();
        firstChunk = false;
        continue;
      }

      const chunk = lines.slice(offset, offset + maxLines);
      this.setFont(style, size);
      this.doc.setTextColor(...color);
      this.doc.text(chunk, x, this.y + baselineOffset);
      this.y += chunk.length * lineHeight;
      offset += chunk.length;

      if (offset < lines.length) {
        this.startNewPage();
        firstChunk = false;
      }
    }
  }

  public addDocumentHeader(title: string, subtitleLine: string): void {
    const titleBlock = this.wrapText(title || "Project Brief", this.contentWidth, 20, FONT.bold, 1.2);
    const subtitleBlock = this.wrapText(subtitleLine, this.contentWidth, 9, FONT.regular, 1.35);
    const totalHeight = titleBlock.height + subtitleBlock.height + 27;
    this.ensureSpace(totalHeight);

    this.drawWrappedLines(
      titleBlock.lines,
      PAGE.marginX,
      20,
      FONT.bold,
      PDF_THEME.navy,
      titleBlock.lineHeight
    );
    this.y += 4;
    this.drawWrappedLines(
      subtitleBlock.lines,
      PAGE.marginX,
      9,
      FONT.regular,
      PDF_THEME.muted,
      subtitleBlock.lineHeight
    );
    this.y += 10;

    this.doc.setDrawColor(...PDF_THEME.border);
    this.doc.setLineWidth(0.8);
    this.doc.line(PAGE.marginX, this.y, this.pageWidth - PAGE.marginX, this.y);
    this.doc.setDrawColor(...PDF_THEME.accent);
    this.doc.setLineWidth(2.4);
    this.doc.line(PAGE.marginX, this.y, PAGE.marginX + 58, this.y);
    this.y += 18;
  }

  public addNonLatinBannerIfNeeded(texts: string[]): void {
    if (!texts.some(hasNonLatinText)) return;
    this.containsNonLatinNotice = true;
    this.addNotice(
      "Language note: unsupported Unicode characters have been replaced with placeholders in this PDF. The original text remains available in BriefReady. Do not treat this export as a complete multilingual record."
    );
  }

  private addNotice(text: string): void {
    const wrapped = this.wrapText(text, this.contentWidth - 26, 8.5, FONT.italic, 1.35);
    const boxHeight = wrapped.height + 16;
    this.ensureSpace(boxHeight + 8);
    this.doc.setFillColor(...PDF_THEME.warningPale);
    this.doc.setDrawColor(240, 222, 190);
    this.doc.roundedRect(PAGE.marginX, this.y, this.contentWidth, boxHeight, 5, 5, "FD");
    this.doc.setFillColor(...PDF_THEME.warning);
    this.doc.rect(PAGE.marginX, this.y, 3, boxHeight, "F");
    this.y += 10;
    this.drawWrappedLines(
      wrapped.lines,
      PAGE.marginX + 13,
      8.5,
      FONT.italic,
      PDF_THEME.warning,
      wrapped.lineHeight
    );
    this.y += 8;
  }

  public addSectionHeading(heading: string, meta?: string): void {
    const height = 29;
    this.ensureSpace(height + 13);
    this.doc.setFillColor(...PDF_THEME.bluePale);
    this.doc.roundedRect(PAGE.marginX, this.y, this.contentWidth, height, 4, 4, "F");
    this.doc.setFillColor(...PDF_THEME.blue);
    this.doc.rect(PAGE.marginX, this.y, 3, height, "F");

    this.drawText(
      heading,
      PAGE.marginX + 13,
      this.y + 19,
      11.5,
      FONT.bold,
      PDF_THEME.navy
    );
    if (meta) {
      this.drawText(
        meta.toUpperCase(),
        PAGE.marginX + this.contentWidth - 10,
        this.y + 18,
        7.5,
        FONT.bold,
        PDF_THEME.muted,
        { align: "right" }
      );
    }
    this.y += height + 11;
  }

  public addParagraph(
    text: string,
    opts: {
      fontSize?: number;
      bold?: boolean;
      italic?: boolean;
      indent?: number;
      color?: RGB;
      spaceAfter?: number;
      width?: number;
    } = {}
  ): void {
    if (!text?.trim()) return;
    const size = opts.fontSize ?? 9.7;
    const indent = opts.indent ?? 0;
    const style: FontStyle = opts.bold
      ? opts.italic
        ? "bolditalic"
        : "bold"
      : opts.italic
        ? "italic"
        : "normal";
    const color = opts.color ?? PDF_THEME.ink;
    const width = opts.width ?? this.contentWidth - indent;
    const wrapped = this.wrapText(text, width, size, style, 1.42);

    this.drawWrappedLines(
      wrapped.lines,
      PAGE.marginX + indent,
      size,
      style,
      color,
      wrapped.lineHeight
    );
    this.y += opts.spaceAfter ?? 6;
  }

  public addBulletLine(text: string, indent = 13): void {
    if (!text?.trim()) return;
    const textX = PAGE.marginX + indent + 10;
    const wrapped = this.wrapText(text, this.contentWidth - indent - 10, 9.7, FONT.regular, 1.42);
    const totalHeight = wrapped.height + 5;
    this.ensureSpace(totalHeight);
    this.doc.setFillColor(...PDF_THEME.blue);
    this.doc.circle(PAGE.marginX + indent + 2.5, this.y - 3.1, 1.8, "F");
    this.drawWrappedLines(
      wrapped.lines,
      textX,
      9.7,
      FONT.regular,
      PDF_THEME.ink,
      wrapped.lineHeight
    );
    this.y += 5;
  }

  public addMetadataGrid(rows: Array<{ label: string; value: string }>): void {
    const filtered = rows.filter((row) => row.label?.trim() && row.value?.trim());
    if (!filtered.length) return;

    const gap = 22;
    const colWidth = (this.contentWidth - gap) / 2;
    const rowGap = 11;

    for (let i = 0; i < filtered.length; i += 2) {
      const left = filtered[i];
      const right = filtered[i + 1];
      const leftLabel = this.wrapText(left.label.toUpperCase(), colWidth, 7.3, FONT.bold, 1.2);
      const leftValue = this.wrapText(left.value, colWidth, 9.8, FONT.medium, 1.3);
      const rightLabel = right
        ? this.wrapText(right.label.toUpperCase(), colWidth, 7.3, FONT.bold, 1.2)
        : null;
      const rightValue = right
        ? this.wrapText(right.value, colWidth, 9.8, FONT.medium, 1.3)
        : null;
      const cellHeight = Math.max(
        leftLabel.height + 2 + leftValue.height,
        rightLabel && rightValue ? rightLabel.height + 2 + rightValue.height : 0
      );
      this.ensureSpace(cellHeight + rowGap);
      const rowStartY = this.y;

      // Left cell
      this.y = rowStartY;
      this.drawWrappedLines(leftLabel.lines, PAGE.marginX, 7.3, FONT.bold, PDF_THEME.muted, leftLabel.lineHeight);
      this.y += 2;
      this.drawWrappedLines(leftValue.lines, PAGE.marginX, 9.8, FONT.medium, PDF_THEME.ink, leftValue.lineHeight);
      const leftEndY = this.y;

      // Right cell starts at the same baseline as the left cell.
      let rightEndY = rowStartY;
      if (right && rightLabel && rightValue) {
        const rightX = PAGE.marginX + colWidth + gap;
        this.y = rowStartY;
        this.drawWrappedLines(rightLabel.lines, rightX, 7.3, FONT.bold, PDF_THEME.muted, rightLabel.lineHeight);
        this.y += 2;
        this.drawWrappedLines(rightValue.lines, rightX, 9.8, FONT.medium, PDF_THEME.ink, rightValue.lineHeight);
        rightEndY = this.y;
      }

      this.y = Math.max(leftEndY, rightEndY) + rowGap;
    }
  }

  private questionLayout(q: BriefQuestionForPdf): QuestionLayout {
    const options = q.options ?? [];
    const selectedIndex = findSelectedOptionIndex(options, q.chosenAnswer);
    const questionLines = this.wrapText(q.question, this.contentWidth - 34, 10.2, FONT.bold, 1.35);
    const optionTextWidth = this.contentWidth - 112;
    const optionLines = options.map((option) =>
      this.wrapText(optionTextWithoutPrefix(option), optionTextWidth, 9.2, FONT.regular, 1.34)
    );
    const customAnswer = q.chosenAnswer?.trim() && selectedIndex < 0
      ? this.wrapText(q.chosenAnswer, this.contentWidth - 42, 9.1, FONT.bold, 1.35)
      : null;

    const optionsHeight = options.length
      ? 17 + optionLines.reduce((sum, item) => sum + Math.max(23, item.height + 8), 0)
      : 0;
    const answerHeight = customAnswer
      ? customAnswer.height + 29
      : q.chosenAnswer?.trim()
        ? 0
        : 14;
    // Mirrors the actual drawing increments, including inner padding. This
    // reservation keeps a normal question card intact on one page.
    const totalHeight = 40 + questionLines.height + optionsHeight + answerHeight + 12;
    return { questionLines, optionLines, selectedIndex, customAnswer, totalHeight };
  }

  public addQuestionBlock(q: BriefQuestionForPdf, index: number): void {
    const options = q.options ?? [];
    const layout = this.questionLayout(q);
    const questionNumber = q.number ?? index + 1;
    const priority = q.priority?.trim();
    const canFitOnOnePage = layout.totalHeight <= this.bottomY - PAGE.contentTop;

    if (canFitOnOnePage) {
      this.ensureSpace(layout.totalHeight + 3);
      this.drawQuestionCard(q, questionNumber, priority, layout, options, true);
      return;
    }

    // Very long question blocks are allowed to continue across pages. Each
    // option remains an intact row whenever its own height fits on a page.
    this.ensureSpace(48);
    this.drawQuestionCard(q, questionNumber, priority, layout, options, false);
  }

  private drawQuestionCard(
    q: BriefQuestionForPdf,
    questionNumber: number,
    priority: string | undefined,
    layout: QuestionLayout,
    options: string[],
    drawOuterCard: boolean
  ): void {
    const startY = this.y;
    const cardX = PAGE.marginX;
    const cardW = this.contentWidth;
    const padX = 13;
    const innerX = cardX + padX;

    if (drawOuterCard) {
      this.doc.setFillColor(...PDF_THEME.white);
      this.doc.setDrawColor(...PDF_THEME.border);
      this.doc.setLineWidth(0.75);
      this.doc.roundedRect(cardX, startY, cardW, layout.totalHeight, 5, 5, "FD");
    }

    this.y += 15;
    this.drawText(
      `QUESTION ${String(questionNumber).padStart(2, "0")}`,
      innerX,
      this.y,
      7.8,
      FONT.bold,
      PDF_THEME.blue
    );
    if (priority) {
      const priorityLabel = priority.toUpperCase().replace(/\s+PRIORITY$/, "");
      this.drawText(
        `${priorityLabel} PRIORITY`,
        cardX + cardW - padX,
        this.y,
        7.3,
        FONT.bold,
        PDF_THEME.muted,
        { align: "right" }
      );
    }

    this.y += 17;
    this.drawWrappedLines(
      layout.questionLines.lines,
      innerX,
      10.2,
      FONT.bold,
      PDF_THEME.navy,
      layout.questionLines.lineHeight
    );
    this.y += 8;

    if (options.length) {
      this.drawText("OPTIONS", innerX, this.y + 7, 7.2, FONT.bold, PDF_THEME.muted);
      this.y += 17;

      options.forEach((option, optionIndex) => {
        const optionLayout = layout.optionLines[optionIndex];
        const selected = optionIndex === layout.selectedIndex;
        const rowHeight = Math.max(23, optionLayout.height + 8);
        this.ensureSpace(rowHeight + 2);

        const rowX = cardX + 8;
        const rowW = cardW - 16;
        const rowY = this.y - 2;

        if (selected) {
          this.doc.setFillColor(...PDF_THEME.bluePale);
          this.doc.roundedRect(rowX, rowY, rowW, rowHeight, 3, 3, "F");
          this.doc.setFillColor(...PDF_THEME.blue);
          this.doc.rect(rowX, rowY, 2.5, rowHeight, "F");
        }

        const letter = String.fromCharCode(65 + (optionIndex % 26));
        this.drawText(
          `${letter}.`,
          innerX + 4,
          this.y + 12,
          9.1,
          FONT.bold,
          selected ? PDF_THEME.blueDark : PDF_THEME.mutedDark
        );

        const optionText = optionTextWithoutPrefix(option);
        const optionLines = this.wrapText(
          optionText,
          this.contentWidth - 112,
          9.2,
          selected ? FONT.bold : FONT.regular,
          1.34
        );
        this.drawWrappedLines(
          optionLines.lines,
          innerX + 27,
          9.2,
          selected ? FONT.bold : FONT.regular,
          PDF_THEME.ink,
          optionLines.lineHeight,
          0
        );

        if (selected) {
          const tagW = 53;
          const tagH = 13;
          const tagX = cardX + cardW - padX - tagW;
          const tagY = rowY + Math.max(4, (rowHeight - tagH) / 2);
          this.doc.setFillColor(...PDF_THEME.blue);
          this.doc.roundedRect(tagX, tagY, tagW, tagH, 3, 3, "F");
          this.drawText("SELECTED", tagX + tagW / 2, tagY + 9, 6.1, FONT.bold, PDF_THEME.white, {
            align: "center",
          });
        }

        this.y = Math.max(this.y, rowY + rowHeight) + 2;
      });
    }

    if (layout.customAnswer && q.chosenAnswer?.trim()) {
      const answerHeight = layout.customAnswer.height + 19;
      this.ensureSpace(answerHeight + 2);
      this.doc.setFillColor(...PDF_THEME.successPale);
      this.doc.setDrawColor(211, 232, 222);
      this.doc.roundedRect(cardX + 8, this.y, cardW - 16, answerHeight, 4, 4, "FD");
      this.drawText("CHOSEN ANSWER", innerX + 4, this.y + 11, 6.9, FONT.bold, PDF_THEME.success);
      this.y += 23;
      this.drawWrappedLines(
        layout.customAnswer.lines,
        innerX + 4,
        9.1,
        FONT.bold,
        PDF_THEME.ink,
        layout.customAnswer.lineHeight
      );
      this.y += 6;
    } else if (!q.chosenAnswer?.trim()) {
      this.ensureSpace(20);
      this.drawText("ANSWER: TO BE CONFIRMED", innerX, this.y + 7, 7.2, FONT.bold, PDF_THEME.muted);
      this.y += 14;
    }

    if (drawOuterCard) {
      this.y = Math.max(this.y, startY + layout.totalHeight) + 11;
    } else {
      this.y += 11;
    }
  }

  public addDecisionCard(item: AgreedClientDecision, index: number, approval = false): void {
    const title = `${index + 1}. ${item.decision}: ${item.answer}`;
    const titleLayout = this.wrapText(title, this.contentWidth - 28, 9.8, FONT.bold, 1.35);
    const detail = `Source: ${item.source}   |   Date: ${item.date}`;
    const detailLayout = this.wrapText(detail, this.contentWidth - 28, 8.1, FONT.regular, 1.35);
    const quoteText = item.quote?.trim()
      ? `${approval ? "Approval evidence" : "Client reply"}: "${item.quote.trim()}"`
      : approval ? "No approval evidence supplied." : "No verbatim client reply recorded.";
    const quoteLayout = this.wrapText(quoteText, this.contentWidth - 42, 8.5, FONT.italic, 1.35);
    const cardHeight = titleLayout.height + detailLayout.height + quoteLayout.height + 35;
    this.ensureSpace(cardHeight + 5);

    const x = PAGE.marginX;
    const w = this.contentWidth;
    this.doc.setFillColor(...PDF_THEME.white);
    this.doc.setDrawColor(...PDF_THEME.border);
    this.doc.roundedRect(x, this.y, w, cardHeight, 5, 5, "FD");
    this.doc.setFillColor(...PDF_THEME.success);
    this.doc.rect(x, this.y, 3, cardHeight, "F");

    this.y += 14;
    this.drawWrappedLines(titleLayout.lines, x + 14, 9.8, FONT.bold, PDF_THEME.navy, titleLayout.lineHeight);
    this.y += 3;
    this.drawWrappedLines(detailLayout.lines, x + 14, 8.1, FONT.regular, PDF_THEME.muted, detailLayout.lineHeight);
    this.y += 5;
    this.drawWrappedLines(quoteLayout.lines, x + 14, 8.5, FONT.italic, PDF_THEME.mutedDark, quoteLayout.lineHeight);
    this.y += 12;
  }

  public addQuotedItem(label: string, quote: string, index: number): void {
    const titleLayout = this.wrapText(`${index + 1}. ${label}`, this.contentWidth - 28, 9.8, FONT.bold, 1.35);
    const quoteLayout = this.wrapText(`Original request: "${quote}"`, this.contentWidth - 42, 8.6, FONT.italic, 1.35);
    const cardHeight = titleLayout.height + quoteLayout.height + 29;
    this.ensureSpace(cardHeight + 5);

    const x = PAGE.marginX;
    this.doc.setFillColor(...PDF_THEME.bluePale2);
    this.doc.setDrawColor(...PDF_THEME.borderLight);
    this.doc.roundedRect(x, this.y, this.contentWidth, cardHeight, 5, 5, "FD");
    this.y += 13;
    this.drawWrappedLines(titleLayout.lines, x + 13, 9.8, FONT.bold, PDF_THEME.navy, titleLayout.lineHeight);
    this.y += 4;
    this.drawWrappedLines(quoteLayout.lines, x + 13, 8.6, FONT.italic, PDF_THEME.mutedDark, quoteLayout.lineHeight);
    this.y += 11;
  }

  public setFooterText(text: string): void {
    this.footerText = text;
  }

  /** Draw a repeating branded header and footer after all pages are created. */
  public addFooter(footerText?: string): void {
    if (footerText) this.footerText = footerText;
    const totalPages = this.doc.getNumberOfPages();

    for (let page = 1; page <= totalPages; page += 1) {
      this.doc.setPage(page);

      // Repeating header
      const logoX = PAGE.marginX;
      const logoY = 25;
      this.doc.setFillColor(...PDF_THEME.navy);
      this.doc.roundedRect(logoX, logoY, 25, 25, 5, 5, "F");
      this.drawText("BR", logoX + 12.5, logoY + 16.5, 9, FONT.bold, PDF_THEME.white, {
        align: "center",
      });
      this.drawText("BriefReady", logoX + 34, logoY + 17, 13, FONT.bold, PDF_THEME.navy);
      this.drawText(
        this.headerLabel,
        this.pageWidth - PAGE.marginX,
        logoY + 16.5,
        8.2,
        FONT.bold,
        PDF_THEME.mutedDark,
        { align: "right" }
      );

      this.doc.setDrawColor(...PDF_THEME.border);
      this.doc.setLineWidth(0.75);
      this.doc.line(PAGE.marginX, 66, this.pageWidth - PAGE.marginX, 66);
      this.doc.setDrawColor(...PDF_THEME.accent);
      this.doc.setLineWidth(2.2);
      this.doc.line(PAGE.marginX, 66, PAGE.marginX + 54, 66);

      // Repeating footer
      this.doc.setDrawColor(...PDF_THEME.border);
      this.doc.setLineWidth(0.65);
      this.doc.line(PAGE.marginX, PAGE.footerLineY, this.pageWidth - PAGE.marginX, PAGE.footerLineY);

      const footer = this.clean(this.footerText);
      const footerLines = this.doc.splitTextToSize(footer, this.contentWidth - 88) as string[];
      const visibleFooterLines = footerLines.slice(0, 2);
      this.setFont(FONT.regular, 7.2);
      this.doc.setTextColor(...PDF_THEME.muted);
      this.doc.text(visibleFooterLines, PAGE.marginX, PAGE.footerTextY);
      this.drawText(
        `Page ${page} of ${totalPages}`,
        this.pageWidth - PAGE.marginX,
        PAGE.footerTextY,
        7.5,
        FONT.bold,
        PDF_THEME.mutedDark,
        { align: "right" }
      );
    }
  }
}

function buildSubtitle(parts: Array<string | undefined | null>): string {
  return parts.map((part) => normalizeTypography(part ?? "")).filter(Boolean).join("   |   ");
}

export function buildStandardBriefPdfDoc(input: StandardBriefPdfInput): {
  doc: jsPDF;
  containsNonLatinNotice: boolean;
} {
  const b = new WordStylePdfBuilder("VERIFIED PROJECT BRIEF");
  const subtitle = buildSubtitle([
    input.clientName ? `Client: ${input.clientName}` : undefined,
    input.projectType ? `Project type: ${input.projectType}` : undefined,
    `Date: ${input.date}`,
    input.version ? `Version: ${input.version}` : undefined,
  ]);

  b.doc.setProperties({ title: `${input.projectTitle || "Project"} - Verified Project Brief` });
  b.addDocumentHeader(input.projectTitle || "Project Brief", subtitle);
  b.addNonLatinBannerIfNeeded([
    input.projectTitle,
    input.date,
    input.clientName ?? "",
    input.projectType ?? "",
    input.overviewSummary ?? "",
    ...(input.metadata ?? []).flatMap((row) => [row.label, row.value]),
    ...(input.confirmedDeliverables ?? []),
    ...(input.scopeTerms ?? []),
    ...(input.confirmedClientDecisions ?? []).flatMap((item) => [item.decision, item.answer, item.source ?? "", item.date ?? "", item.quote ?? ""]),
    ...(input.responsibilitiesAndNotes ?? []),
    ...(input.questions ?? []).flatMap((q) => [
      q.question,
      ...(q.options ?? []),
      q.chosenAnswer ?? "",
    ]),
  ]);

  b.addSectionHeading("Project overview");
  b.addParagraph(
    input.overviewSummary || "Scope summary pending final client confirmation.",
    { fontSize: 9.8, spaceAfter: 11 }
  );

  const metadata = input.metadata ?? [];
  if (metadata.length) b.addMetadataGrid(metadata);

  b.addSectionHeading(
    "Confirmed deliverables",
    `${input.confirmedDeliverables?.length ?? 0} ITEMS`
  );
  if (!input.confirmedDeliverables?.length) {
    b.addParagraph("No deliverables have been confirmed yet.", {
      italic: true,
      color: PDF_THEME.muted,
      indent: 5,
      spaceAfter: 8,
    });
  } else {
    input.confirmedDeliverables.forEach((item) => b.addBulletLine(item));
  }

  if (input.scopeTerms?.length) {
    b.addSectionHeading("Confirmed Scope Terms");
    input.scopeTerms.forEach(term => b.addBulletLine(term));
  }

  if (input.confirmedClientDecisions?.length) {
    b.addSectionHeading("Confirmed Clarification Replies", `${input.confirmedClientDecisions.length} DECISIONS`);
    input.confirmedClientDecisions.forEach((item) => {
      const attribution = [item.source, item.date].filter(Boolean).join(" · ");
      b.addBulletLine(`${item.decision}: ${item.answer}${attribution ? ` (${attribution})` : ""}${item.quote ? ` - Reply evidence: "${item.quote}"` : ""}`);
    });
  }

  if (input.responsibilitiesAndNotes?.length) {
    b.addSectionHeading("Responsibilities, exclusions & notes");
    input.responsibilitiesAndNotes.forEach((note) => b.addBulletLine(note));
  }

  if (input.questions?.length) {
    b.addSectionHeading("Client questions & selected answers", `${input.questions.length} QUESTIONS`);
    input.questions.forEach((question, index) => b.addQuestionBlock(question, index));
  }

  b.addFooter(
    `Generated ${input.date} by BriefReady. Unanswered items remain subject to client confirmation.`
  );
  return { doc: b.doc, containsNonLatinNotice: b.containsNonLatinNotice };
}

export function buildAgreedBriefPdfDoc(input: AgreedBriefPdfInput): {
  doc: jsPDF;
  containsNonLatinNotice: boolean;
} {
  const b = new WordStylePdfBuilder("AGREED PROJECT BRIEF");
  b.doc.setProperties({ title: `${input.projectTitle || "Project"} - Agreed Brief` });
  b.addDocumentHeader(
    `${input.projectTitle || "Project Brief"} - Agreed Brief`,
    buildSubtitle([`Date: ${input.date}`, `Version: ${input.version}`])
  );
  b.addNonLatinBannerIfNeeded([
    input.projectTitle,
    input.date,
    input.version,
    ...[...(input.scopeApprovals ?? []), ...(input.agreedWithClient ?? [])].flatMap((item) => [
      item.decision,
      item.answer,
      item.source,
      item.date,
      item.quote ?? "",
    ]),
    ...(input.scopeTerms ?? []),
    ...(input.confirmedClientDecisions ?? []).flatMap((item) => [item.decision, item.answer, item.source, item.date, item.quote ?? ""]),
    ...input.confirmedFromOriginal.flatMap((item) => [item.label, item.quote]),
    ...input.stillToBeConfirmed,
    input.exclusions ?? "",
    input.budget ?? "",
    ...(input.questions ?? []).flatMap((q) => [
      q.question,
      ...(q.options ?? []),
      q.chosenAnswer ?? "",
    ]),
  ]);

  if (input.budget) b.addMetadataGrid([{ label: "Budget", value: input.budget }]);

  if (input.scopeApprovals) {
    b.addSectionHeading("Recorded Scope Approvals", `${input.scopeApprovals.length} APPROVALS`);
    if (!input.scopeApprovals.length) {
      b.addParagraph("No scope approvals recorded yet.", { italic: true, color: PDF_THEME.muted, indent: 5 });
    }
    input.scopeApprovals.forEach((item, index) => b.addDecisionCard(item, index, true));
  }
  // Older callers supplied general agreements, including clarification replies.
  if (input.agreedWithClient?.length) {
    b.addSectionHeading("Agreed with the client", `${input.agreedWithClient.length} DECISIONS`);
    input.agreedWithClient.forEach((item, index) => b.addDecisionCard(item, index));
  }

  if (input.scopeTerms?.length) {
    b.addSectionHeading("Confirmed Scope Terms");
    input.scopeTerms.forEach(term => b.addBulletLine(term));
  }

  if (input.confirmedClientDecisions?.length) {
    b.addSectionHeading("Confirmed Clarification Replies", `${input.confirmedClientDecisions.length} DECISIONS`);
    input.confirmedClientDecisions.forEach((item, index) => b.addDecisionCard(item, index));
  }

  b.addSectionHeading(
    "Confirmed from the original request",
    `${input.confirmedFromOriginal.length} ITEMS`
  );
  if (!input.confirmedFromOriginal.length) {
    b.addParagraph("No original-request items are listed.", {
      italic: true,
      color: PDF_THEME.muted,
      indent: 5,
    });
  } else {
    input.confirmedFromOriginal.forEach((item, index) =>
      b.addQuotedItem(item.label, item.quote, index)
    );
  }

  if (input.exclusions?.trim()) {
    b.addSectionHeading("Exclusions / Out of scope");

    input.exclusions
      .split(/\r?\n/)
      .map((entry) => entry.trim())
      .filter(Boolean)
      .forEach((entry) => b.addBulletLine(entry));
  }

  b.addSectionHeading(
    "Still to be confirmed",
    `${input.stillToBeConfirmed.length} OPEN ITEMS`
  );
  if (!input.stillToBeConfirmed.length) {
    b.addParagraph("No open items remain.", {
      italic: true,
      color: PDF_THEME.success,
      indent: 5,
    });
  } else {
    input.stillToBeConfirmed.forEach((item) => b.addBulletLine(`${item} - To be confirmed`));
  }

  if (input.questions?.length) {
    b.addSectionHeading("Question & answer record", `${input.questions.length} QUESTIONS`);
    input.questions.forEach((question, index) => b.addQuestionBlock(question, index));
  }

  b.addFooter(
    `Prepared on ${input.date} from project records. This document is not a signed agreement.`
  );
  return { doc: b.doc, containsNonLatinNotice: b.containsNonLatinNotice };
}

function adaptLegacyBriefPdfInput(input: LegacyBriefPdfInput): StandardBriefPdfInput {
  const responsibilitiesAndNotes = [
    ...input.brief.clientResponsibilities.map((item) => `Client responsibility: ${item}`),
    input.exclusions.trim() ? `Exclusions / out of scope: ${input.exclusions.trim()}` : "",
    input.notes.trim() ? `Freelancer notes: ${input.notes.trim()}` : "",
  ].filter(Boolean);

  return {
    projectTitle: input.brief.projectType || "Project Brief",
    version: input.version,
    date: new Date().toISOString().slice(0, 10),
    clientName: input.clientName,
    confirmedClientDecisions: input.confirmedClientDecisions,
    scopeTerms: input.scopeTerms,
    projectType: input.brief.projectType,
    overviewSummary: input.brief.summary,
    metadata: [
      { label: "Timeline", value: input.brief.timeline },
      { label: "Budget", value: input.brief.budget },
      { label: "Detected language", value: input.detectedLanguage },
      { label: "Output language", value: input.outputLanguage },
    ],
    confirmedDeliverables: input.deliverables.map((item) => item.text),
    responsibilitiesAndNotes,
    questions: input.questions.map((question, index) => ({
      number: index + 1,
      question: question.question,
      options: question.options,
      chosenAnswer: input.selectedAnswers?.[question.id],
      priority: question.priority,
    })),
  };
}

export function exportBriefToPdf(input: StandardBriefPdfInput): void;
export function exportBriefToPdf(input: LegacyBriefPdfInput): void;
export function exportBriefToPdf(
  input: StandardBriefPdfInput | LegacyBriefPdfInput
): void {
  const standardInput = "brief" in input
    ? adaptLegacyBriefPdfInput(input)
    : input;
  const { doc } = buildStandardBriefPdfDoc(standardInput);
  const slug = cleanFileName(standardInput.projectTitle || "project-brief");
  doc.save(`${slug || "briefready"}-brief.pdf`);
}

export function exportAgreedBriefToPdf(input: AgreedBriefPdfInput): void {
  const { doc } = buildAgreedBriefPdfDoc(input);
  const slug = cleanFileName(input.projectTitle || "agreed-brief");
  const version = cleanFileName(input.version || "latest");
  doc.save(`${slug || "briefready"}-agreed-brief-${version || "latest"}.pdf`);
}

/*
 * IMPORTANT FONT NOTE
 * -------------------
 * This module keeps the existing jsPDF approach and uses Helvetica by default.
 * jsPDF's built-in fonts are not full Unicode fonts. If clients can enter Hindi,
 * Marathi, or other complex scripts, embed suitable fonts and verify shaping,
 * ligatures, and line wrapping. For reliable complex-script rendering, prefer
 * generating the PDF from HTML/CSS using Chromium (Playwright/Puppeteer) with
 * web fonts loaded and print CSS applied.
 */
