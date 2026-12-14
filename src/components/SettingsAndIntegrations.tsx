"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  Cpu,
  Download,
  FileDown,
  FileText,
  ImagePlus,
  Loader2,
  Mic,
  Moon,
  Plug,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import type { OutputLanguage } from "@/lib/schema";
import { DOCUMENT_ACCEPT, DOCUMENT_PRIVACY } from "@/lib/fileImport";
import { useDocumentImport, type DocumentReceiver } from "./useDocumentImport";
import {
  exportProjectBackup,
  restoreProjectBackup,
  MAX_BACKUP_BYTES,
  DEFAULT_SETTINGS,
  saveWorkspaceSettings,
  type SavedBriefEntry,
  type ThemeMode,
  type WorkspaceSettings,
} from "@/lib/workspaceStore";

interface IntegrationsViewProps {
  onRestored: (entries: SavedBriefEntry[]) => void;
  restoreBlocked: boolean;
  savedBriefs: SavedBriefEntry[];
  hasActiveBrief: boolean;
  onImportTextToWorkbench: DocumentReceiver;
  onExportCurrentPdf: () => void;
  onExportCurrentMarkdown: () => void;
}

export function IntegrationsView({
  onRestored,
  restoreBlocked,
  savedBriefs,
  hasActiveBrief,
  onImportTextToWorkbench,
  onExportCurrentPdf,
  onExportCurrentMarkdown,
}: IntegrationsViewProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const imageRef = useRef<HTMLInputElement | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [isReadingImage, setIsReadingImage] = useState(false);
  const [backupStatus, setBackupStatus] = useState("");
  const [restoring, setRestoring] = useState(false);
  const pending = useRef<File | null>(null);
  useEffect(() => () => { pending.current = null; }, []);

  const documents = useDocumentImport(onImportTextToWorkbench, setImportStatus);

  function handleChatImport(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!isReadingImage) void documents.read(files);
  }

  async function handleScreenshotImport(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsReadingImage(true);
    setImportStatus("Reading text from screenshot...");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/extract-image", {
        method: "POST",
        body: formData,
      });
      const data: unknown = await res.json();
      if (!res.ok) {
        const msg =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof (data as { error: unknown }).error === "string"
            ? (data as { error: string }).error
            : "Could not read screenshot.";
        setImportStatus(msg);
        return;
      }
      const extracted =
        typeof data === "object" &&
        data !== null &&
        "text" in data &&
        typeof (data as { text: unknown }).text === "string"
          ? (data as { text: string }).text
          : "";
      if (!extracted.trim()) {
        setImportStatus("No readable text found in that screenshot.");
        return;
      }
      setImportStatus("Screenshot text extracted. Opening Audit Workbench...");
      onImportTextToWorkbench(extracted);
    } catch {
      setImportStatus("Network error while reading screenshot.");
    } finally {
      setIsReadingImage(false);
      if (imageRef.current) imageRef.current.value = "";
    }
  }

  function handleBackupJson() {
    try {
      const blob = new Blob([exportProjectBackup()], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "briefready-projects-" + new Date().toISOString().slice(0, 10) + ".json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setBackupStatus("Download requested. Check your downloads before clearing projects.");
    } catch (error) {
      setBackupStatus(error instanceof Error ? error.message : "Backup could not be created.");
    }
  }

  async function handleProjectImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || pending.current || restoreBlocked) return;
    if (file.size > MAX_BACKUP_BYTES) return setBackupStatus("Choose a backup no larger than 10 MiB.");
    pending.current = file;
    setRestoring(true);
    setBackupStatus("Checking backup…");
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      if (pending.current !== file) return;
      const { entries, version, summary } = restoreProjectBackup(text);
      onRestored(entries);
      const { added, skipped, conflicting, rejected } = summary;
      setBackupStatus(`Added ${added} · Skipped ${skipped} · Conflicting ${conflicting} · Rejected ${rejected}. Existing records were kept.` +
        (version === 1 ? " Legacy files can only restore the data they contain. Missing history and approvals cannot be recovered." : ""));
    } catch (error) {
      setBackupStatus(error instanceof DOMException ? "Restore failed. Check browser storage permissions and free space." :
        error instanceof Error ? error.message : "Could not read this backup.");
    } finally {
      pending.current = null;
      setRestoring(false);
    }
  }

  return (
    <section
      aria-label="Integrations and import export tools"
      className="animate-panel space-y-6"
    >
      <div>
        <h1 className="type-h1 flex items-center gap-2">
          <Plug className="h-5 w-5 text-brand" aria-hidden="true" />
          Integrations &amp; Export Hub
        </h1>
        <p className="type-small mt-0.5 text-secondary">
          Import PDF chats, WhatsApp exports, email, notes or screenshots and review the text before analysis.
        </p>
      </div>

      {importStatus && (
        <p
          role="status"
          className="type-small rounded-control border border-border bg-surface-subtle px-3.5 py-2 text-secondary"
        >
          {importStatus}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {/* WhatsApp, Gmail & Notepad Importer */}
        <div className="flex flex-col justify-between gap-4 rounded-card border border-border bg-surface p-5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="type-h3 flex items-center gap-2">
                <Upload className="h-4 w-4 text-brand" aria-hidden="true" />
                PDF, WhatsApp, Gmail &amp; notes
              </h2>
              <span className="rounded-pill border border-confirmed-border bg-confirmed-bg px-2.5 py-0.5 text-[11px] font-semibold text-confirmed-text">
                Active
              </span>
            </div>
            <p className="type-small text-secondary">
              Choose up to five text PDFs, TXT chats, EML messages or MD notes for an editable preview. {DOCUMENT_PRIVACY}
            </p>
          </div>

          <div>
            <input
              ref={fileRef}
              type="file"
              accept={DOCUMENT_ACCEPT}
              multiple
              onChange={handleChatImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={documents.reading || isReadingImage}
              className="btn-primary"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Import PDF / TXT / EML / MD
            </button>
          </div>
        </div>

        {/* Screenshot AI Reader */}
        <div className="flex flex-col justify-between gap-4 rounded-card border border-border bg-surface p-5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="type-h3 flex items-center gap-2">
                <ImagePlus className="h-4 w-4 text-brand" aria-hidden="true" />
                Screenshot Reader (Gemini Vision)
              </h2>
              <span className="rounded-pill border border-confirmed-border bg-confirmed-bg px-2.5 py-0.5 text-[11px] font-semibold text-confirmed-text">
                PNG • JPG • WEBP
              </span>
            </div>
            <p className="type-small text-secondary">
              Upload a WhatsApp, Instagram DM, or email screenshot (or press{" "}
              <code>Ctrl+V</code> inside the workbench). Gemini transcribes the
              client&apos;s exact words so you can edit and audit them.
            </p>
          </div>

          <div>
            <input
              ref={imageRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleScreenshotImport}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => imageRef.current?.click()}
              disabled={isReadingImage || documents.reading}
              className="btn-secondary"
            >
              {isReadingImage ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin text-brand"
                    aria-hidden="true"
                  />
                  Reading screenshot...
                </>
              ) : (
                <>
                  <ImagePlus className="h-4 w-4" aria-hidden="true" />
                  Upload screenshot
                </>
              )}
            </button>
          </div>
        </div>

        {/* Browser Voice Dictation */}
        <div className="flex flex-col justify-between gap-4 rounded-card border border-border bg-surface p-5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="type-h3 flex items-center gap-2">
                <Mic className="h-4 w-4 text-brand" aria-hidden="true" />
                Multilingual Voice Dictation
              </h2>
              <span className="rounded-pill border border-confirmed-border bg-confirmed-bg px-2.5 py-0.5 text-[11px] font-semibold text-confirmed-text">
                Web Speech API
              </span>
            </div>
            <p className="type-small text-secondary">
              Choose English (India), Hindi or Marathi in the workbench. Hinglish is best-effort.
              The language selector guides recognition. Suggestions use the resulting text.
              Stop recording to switch languages and continue editing the same request.
            </p>
          </div>

          <p className="type-small text-muted">
            Availability varies by browser and device. Your browser may send audio to its speech provider.
            BriefReady does not directly store audio recordings.
          </p>
        </div>

        {/* Document Exporters */}
        <div className="flex flex-col justify-between gap-4 rounded-card border border-border bg-surface p-5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="type-h3 flex items-center gap-2">
                <FileDown className="h-4 w-4 text-brand" aria-hidden="true" />
                Document &amp; Workspace Exports
              </h2>
              <span className="rounded-pill border border-border bg-surface-subtle px-2.5 py-0.5 text-[11px] font-semibold text-secondary">
                PDF • MD • JSON
              </span>
            </div>
            <p className="type-small text-secondary">
              Download your active edited brief as a branded PDF or Markdown
              file, or export all {savedBriefs.length} locally saved brief(s) as
              a portable JSON backup.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onExportCurrentPdf}
              disabled={!hasActiveBrief}
              className="btn-secondary !min-h-[38px] !px-3 !text-[13px]"
            >
              <FileDown className="h-4 w-4" aria-hidden="true" />
              Active PDF
            </button>
            <button
              type="button"
              onClick={onExportCurrentMarkdown}
              disabled={!hasActiveBrief}
              className="btn-secondary !min-h-[38px] !px-3 !text-[13px]"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              Active Markdown
            </button>
            <button
              type="button"
              onClick={handleBackupJson}
              disabled={!savedBriefs.length || restoring}
              className="btn-secondary !min-h-[38px] !px-3 !text-[13px]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Backup JSON ({savedBriefs.length})
            </button>
            <label className="btn-secondary !min-h-[38px] cursor-pointer !px-3 !text-[13px]">
              {restoring ? "Restoring…" : "Restore JSON backup"}
              <input type="file" accept="application/json,.json" disabled={restoring || restoreBlocked}
                className="sr-only" onChange={handleProjectImport} />
            </label>
          </div>
          <p className="type-small text-unclear-text">
            JSON backups are unencrypted and may contain sensitive client messages, replies and approval evidence.
            Store them securely. Restoration keeps existing projects when IDs conflict.
          </p>
          {restoreBlocked && <p>Finish analysis or save pending edits before restoring. Backups include saved data only.</p>}
          {backupStatus && <p role="status" className="type-small text-secondary">{backupStatus}</p>}
        </div>

        {/* 3-Tier AI Engine Status */}
        <div className="flex flex-col justify-between gap-4 rounded-card border border-border bg-surface p-5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="type-h3 flex items-center gap-2">
                <Cpu className="h-4 w-4 text-brand" aria-hidden="true" />
                3-Tier Resilient Audit Engine
              </h2>
              <span className="rounded-pill border border-confirmed-border bg-confirmed-bg px-2.5 py-0.5 text-[11px] font-semibold text-confirmed-text">
                Auto-Failover
              </span>
            </div>
            <p className="type-small text-secondary">
              Requests pass through PII redaction and exact quote verification
              across three automatic tiers:
            </p>
          </div>

          <ol className="space-y-1.5 text-[13px] text-secondary">
            <li>
              <strong className="text-ink">1. Primary:</strong> Google Gemini
              (structured Zod schema extraction)
            </li>
            <li>
              <strong className="text-ink">2. Failover:</strong> Groq fast
              inference if Gemini is rate-limited
            </li>
            <li>
              <strong className="text-ink">3. Offline Fallback:</strong>{" "}
              Deterministic Rule-Only engine (0 API calls)
            </li>
          </ol>
        </div>
      </div>
    </section>
  );
}

interface SettingsViewProps {
  settings: WorkspaceSettings;
  onSettingsChange: (next: WorkspaceSettings) => void;
  theme: ThemeMode;
  onThemeChange: (next: ThemeMode) => void;
  savedCount: number;
  onClearHistory: () => void;
  onPreviewSplash: () => void;
}

const OUTPUT_LANGUAGES: OutputLanguage[] = [
  "English",
  "Hinglish",
  "Hindi",
  "Marathi",
];

const THEME_CARDS: Array<{
  id: ThemeMode;
  name: string;
  desc: string;
  swatches: [string, string, string];
}> = [
  {
    id: "editorial",
    name: "Warm Editorial",
    desc: "Warm paper canvas, crisp borders, and burnt orange accents.",
    swatches: ["#FAF7F2", "#FFFFFF", "#C2410C"],
  },
  {
    id: "minimal",
    name: "Minimalist Light",
    desc: "Softer borders and slightly larger 16px body text for calm reading.",
    swatches: ["#FDFCFA", "#F7F5F0", "#C2410C"],
  },
  {
    id: "dark",
    name: "Midnight Focus (Dark)",
    desc: "Deep warm charcoal surfaces with high-contrast amber-orange controls.",
    swatches: ["#14110F", "#1C1917", "#FB923C"],
  },
];

export function SettingsView({
  settings,
  onSettingsChange,
  theme,
  onThemeChange,
  savedCount,
  onClearHistory,
  onPreviewSplash,
}: SettingsViewProps) {
  const [form, setForm] = useState<WorkspaceSettings>(settings);
  const [savedNotice, setSavedNotice] = useState(false);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const persisted = saveWorkspaceSettings(form);
    onSettingsChange(persisted);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  }

  function handleResetDefaults() {
    const persisted = saveWorkspaceSettings(DEFAULT_SETTINGS);
    setForm(persisted);
    onSettingsChange(persisted);
  }

  return (
    <section
      aria-label="Workspace settings and profile"
      className="animate-panel space-y-6"
    >
      <div>
        <h1 className="type-h1 flex items-center gap-2">
          <Settings className="h-5 w-5 text-brand" aria-hidden="true" />
          Settings &amp; Account
        </h1>
        <p className="type-small mt-0.5 text-secondary">
          Customize your local studio profile, color theme, and default brief
          language. All preferences stay on your device.
        </p>
      </div>

      {/* Appearance / 3 Themes */}
      <div className="space-y-3 rounded-card border border-border bg-surface p-5">
        <h2 className="type-h3">Appearance &amp; Theme</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {THEME_CARDS.map((card) => {
            const active = theme === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onThemeChange(card.id)}
                aria-pressed={active}
                className={`flex flex-col items-start gap-2 rounded-card border p-4 text-left transition-colors ${
                  active
                    ? "border-brand bg-brand-tint"
                    : "border-border bg-page hover:bg-surface-subtle"
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-ink">
                    {card.id === "dark" ? (
                      <Moon className="h-4 w-4 text-brand" aria-hidden="true" />
                    ) : card.id === "editorial" ? (
                      <Sun className="h-4 w-4 text-brand" aria-hidden="true" />
                    ) : (
                      <Sparkles
                        className="h-4 w-4 text-brand"
                        aria-hidden="true"
                      />
                    )}
                    {card.name}
                  </span>
                  {active && (
                    <Check
                      className="h-4 w-4 text-brand"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <p className="text-[12px] leading-relaxed text-secondary">
                  {card.desc}
                </p>

                <div className="mt-1 flex items-center gap-1.5">
                  {card.swatches.map((hex) => (
                    <span
                      key={hex}
                      className="h-4 w-4 rounded-pill border border-border-strong"
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Studio Profile & Defaults */}
      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-card border border-border bg-surface p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="type-h3">Local Studio Profile</h2>
          <span className="inline-flex items-center gap-1 text-[12px] font-medium text-confirmed-text">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Stored in browser only
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="settings-display-name"
              className="type-label mb-1 block text-secondary"
            >
              Your name
            </label>
            <input
              id="settings-display-name"
              type="text"
              value={form.displayName}
              onChange={(e) =>
                setForm({ ...form, displayName: e.target.value })
              }
              className="min-h-[42px] w-full rounded-control border border-border-strong bg-page px-3 text-[14px] text-body"
            />
          </div>

          <div>
            <label
              htmlFor="settings-studio-name"
              className="type-label mb-1 block text-secondary"
            >
              Studio / Team name
            </label>
            <input
              id="settings-studio-name"
              type="text"
              value={form.studioName}
              onChange={(e) => setForm({ ...form, studioName: e.target.value })}
              className="min-h-[42px] w-full rounded-control border border-border-strong bg-page px-3 text-[14px] text-body"
            />
          </div>

          <div>
            <label
              htmlFor="settings-tier-label"
              className="type-label mb-1 block text-secondary"
            >
              Workspace role label
            </label>
            <input
              id="settings-tier-label"
              type="text"
              value={form.tierLabel}
              onChange={(e) => setForm({ ...form, tierLabel: e.target.value })}
              className="min-h-[42px] w-full rounded-control border border-border-strong bg-page px-3 text-[14px] text-body"
            />
          </div>

          <div>
            <label
              htmlFor="settings-default-lang"
              className="type-label mb-1 block text-secondary"
            >
              Default brief language
            </label>
            <select
              id="settings-default-lang"
              value={form.defaultOutputLanguage}
              onChange={(e) =>
                setForm({
                  ...form,
                  defaultOutputLanguage: e.target.value as OutputLanguage,
                })
              }
              className="min-h-[42px] w-full rounded-control border border-border-strong bg-page px-3 text-[14px] text-ink"
            >
              {OUTPUT_LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-control border border-border bg-page px-3.5 py-2.5">
          <div>
            <p className="text-[14px] font-medium text-ink">
              Show workspace boot splash on startup
            </p>
            <p className="text-[12px] text-muted">
              Displays the 3-step initialization card when opening BriefReady.
            </p>
          </div>
          <input
            type="checkbox"
            checked={form.showSplashOnBoot}
            onChange={(e) =>
              setForm({ ...form, showSplashOnBoot: e.target.checked })
            }
            className="h-5 w-5 accent-brand"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="btn-ghost"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset defaults
            </button>
            <button
              type="button"
              onClick={onPreviewSplash}
              className="btn-ghost"
            >
              Preview loading screen
            </button>
          </div>

          <button type="submit" className="btn-primary">
            {savedNotice ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                Settings saved
              </>
            ) : (
              <>
                <Save className="h-4 w-4" aria-hidden="true" />
                Save preferences
              </>
            )}
          </button>
        </div>
      </form>

      {/* Local Data Control */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-missing-border bg-surface p-5">
        <div>
          <h2 className="type-h3 text-missing-text">Clear saved projects</h2>
          <p className="type-small text-secondary">
            Remove all {savedCount} saved brief(s) from this browser&apos;s
            storage, including decisions, approvals and version history. Contacts and settings are kept.
          </p>
        </div>
        <button
          type="button"
          onClick={onClearHistory}
          disabled={savedCount === 0}
          className="btn-secondary !border-missing-border !text-missing-text hover:!bg-missing-bg"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Clear saved briefs ({savedCount})
        </button>
      </div>
    </section>
  );
}
