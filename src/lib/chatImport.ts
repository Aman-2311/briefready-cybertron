export interface ImportedChatResult {
  consolidatedText: string;
  messageCount: number;
  fileCount: number;
  skippedSystemLines: number;
}

interface ParsedMessage {
  timestamp: number | null;
  order: number;
  sender: string | null;
  body: string;
}

// Matches Android ("12/08/26, 4:10 pm - Name: msg") and iOS ("[12/08/26, 4:10:12 PM] Name: msg") exports
const WHATSAPP_LINE_REGEX =
  /^\[?(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[apAP][mM])?)\]?\s*(?:[-–—]\s*)?([^:]+?):\s*(.*)$/;

const SYSTEM_NOISE_PATTERNS = [
  /messages and calls are end-to-end encrypted/i,
  /^<media omitted>$/i,
  /^image omitted$/i,
  /^video omitted$/i,
  /^audio omitted$/i,
  /^document omitted$/i,
  /^this message was deleted$/i,
  /^you deleted this message$/i,
  /^null$/i,
];

function parseWhatsAppDate(datePart: string, timePart: string): number | null {
  const parts = datePart.split(/[\/.-]/).map((n) => Number.parseInt(n, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;

  // WhatsApp in India defaults to DD/MM/YY(YY); fallback if middle value > 12
  let [day, month, year] = parts;
  if (month > 12 && day <= 12) {
    [day, month] = [month, day];
  }
  if (year < 100) year += 2000;

  const timeMatch = timePart.match(
    /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]m)?$/i
  );
  if (!timeMatch) return null;

  let hours = Number.parseInt(timeMatch[1], 10);
  const minutes = Number.parseInt(timeMatch[2], 10);
  const seconds = timeMatch[3] ? Number.parseInt(timeMatch[3], 10) : 0;
  const meridiem = timeMatch[4]?.toLowerCase();

  if (meridiem === "pm" && hours < 12) hours += 12;
  if (meridiem === "am" && hours === 12) hours = 0;

  const ts = new Date(year, month - 1, day, hours, minutes, seconds).getTime();
  return Number.isNaN(ts) ? null : ts;
}

function isSystemNoise(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  return SYSTEM_NOISE_PATTERNS.some((pattern) => pattern.test(trimmed));
}

function parseSingleFile(
  rawContent: string,
  orderOffset: number
): { messages: ParsedMessage[]; skipped: number } {
  const normalized = rawContent
    .replace(/\r\n/g, "\n")
    .replace(/[\u200e\u200f]/g, "");
  const lines = normalized.split("\n");
  const messages: ParsedMessage[] = [];
  let skipped = 0;
  let current: ParsedMessage | null = null;
  let matchedWhatsApp = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    const waMatch = line.match(WHATSAPP_LINE_REGEX);

    if (waMatch) {
      matchedWhatsApp = true;
      if (current && !isSystemNoise(current.body)) {
        messages.push(current);
      } else if (current) {
        skipped += 1;
      }

      const [, datePart, timePart, sender, body] = waMatch;
      current = {
        timestamp: parseWhatsAppDate(datePart, timePart),
        order: orderOffset + i,
        sender: sender.trim(),
        body: body.trim(),
      };
    } else if (current && line) {
      // Multi-line WhatsApp message continuation
      current.body = `${current.body} ${line}`.trim();
    }
  }

  if (current) {
    if (!isSystemNoise(current.body)) messages.push(current);
    else skipped += 1;
  }

  // Fallback for exported emails or plain-text chats
  if (!matchedWhatsApp) {
    const dateHeader = normalized.match(/^Date:\s*(.+)$/im);
    const parsedEmailDate = dateHeader ? Date.parse(dateHeader[1].trim()) : NaN;
    const fromHeader = normalized.match(/^From:\s*([^<\n]+)/im);

    // Strip standard email transport headers, keep Subject + body
    const cleanedBody = normalized
      .replace(
        /^(?:From|To|Cc|Bcc|Date|Message-ID|MIME-Version|Content-Type):.*$/gim,
        ""
      )
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    if (cleanedBody) {
      messages.push({
        timestamp: Number.isNaN(parsedEmailDate) ? null : parsedEmailDate,
        order: orderOffset,
        sender: fromHeader ? fromHeader[1].trim() : null,
        body: cleanedBody,
      });
    }
  }

  return { messages, skipped };
}

/**
 * Consolidates one or more WhatsApp/Email text exports in chronological order
 * while preserving the client's exact wording for quote verification.
 */
export function consolidateChatTexts(rawFiles: string[]): ImportedChatResult {
  const allMessages: ParsedMessage[] = [];
  let skippedSystemLines = 0;

  rawFiles.forEach((content, idx) => {
    const parsed = parseSingleFile(content, idx * 100_000);
    allMessages.push(...parsed.messages);
    skippedSystemLines += parsed.skipped;
  });

  // Sort chronologically when timestamps exist; preserve original order otherwise
  allMessages.sort((a, b) => {
    if (
      a.timestamp !== null &&
      b.timestamp !== null &&
      a.timestamp !== b.timestamp
    ) {
      return a.timestamp - b.timestamp;
    }
    return a.order - b.order;
  });

  const consolidatedText = allMessages
    .map((m) => (m.sender ? `${m.sender}: ${m.body}` : m.body))
    .join("\n");

  return {
    consolidatedText,
    messageCount: allMessages.length,
    fileCount: rawFiles.length,
    skippedSystemLines,
  };
}