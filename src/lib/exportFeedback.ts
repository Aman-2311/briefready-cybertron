export type ExportFeedback = {
  kind: "success" | "error";
  message: string;
} | null;

export type ExportFeedbackTimer = {
  current: ReturnType<typeof setTimeout> | null;
};

const EXPORT_FEEDBACK_DURATION_MS = 2500;
const DOWNLOAD_URL_REVOCATION_DELAY_MS = 1000;

export function clearExportFeedbackTimer(timer: ExportFeedbackTimer): void {
  if (timer.current !== null) clearTimeout(timer.current);
  timer.current = null;
}

export function runExportWithFeedback(
  action: () => void | boolean,
  setFeedback: (feedback: ExportFeedback) => void,
  timer: ExportFeedbackTimer,
  successMessage: string
): boolean {
  clearExportFeedbackTimer(timer);

  try {
    if (action() === false) {
      setFeedback(null);
      return false;
    }
  } catch {
    setFeedback({ kind: "error", message: "Export failed. Please retry." });
    const errorTimer = setTimeout(() => {
      if (timer.current !== errorTimer) return;
      timer.current = null;
      setFeedback(null);
    }, EXPORT_FEEDBACK_DURATION_MS);
    timer.current = errorTimer;
    return false;
  }

  setFeedback({ kind: "success", message: successMessage });
  const successTimer = setTimeout(() => {
    if (timer.current !== successTimer) return;
    timer.current = null;
    setFeedback(null);
  }, EXPORT_FEEDBACK_DURATION_MS);
  timer.current = successTimer;
  return true;
}

export function downloadTextFile(
  filename: string,
  contents: string,
  mimeType: string
): void {
  const blob = new Blob([contents], { type: mimeType });
  const url = URL.createObjectURL(blob);
  let anchor: HTMLAnchorElement | null = null;
  try {
    anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_REVOCATION_DELAY_MS);
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  } finally {
    anchor?.remove();
  }
}

// Preserve generated task checkboxes while treating HTML and link syntax
// supplied by clients as text in downstream Markdown viewers.
export function escapeBriefMarkdown(text: string): string {
  return text.replace(/^- \[[ x]\] |[\\&<\[]/gm, token => {
    switch (token) {
      case "\\": return "\\\\";
      case "&": return "&amp;";
      case "<": return "&lt;";
      case "[": return "\\[";
      default: return token;
    }
  });
}
