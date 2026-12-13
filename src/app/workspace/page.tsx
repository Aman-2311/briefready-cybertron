"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  FileDown,
  Pencil,
  RotateCcw,
} from "lucide-react";
import {
  AuditResultSchema,
  type AuditQuestion,
  type AuditResult,
  type BriefDraft,
  type OutputLanguage,
} from "@/lib/schema";
import { MAX_INPUT_CHARS, MIN_INPUT_CHARS } from "@/lib/constants";
import {
  exportAgreedBriefToPdf,
  exportBriefToPdf,
  type DeliverableEntry,
} from "@/lib/pdfExport";
import {
  DEFAULT_SETTINGS,
  loadContacts,
  loadSavedBriefs,
  loadWorkspaceSettings,
  createSavedBrief,
  updateSavedBrief,
  saveStoredTheme,
  type ClientContact,
  type SavedBriefEntry,
  type ThemeMode,
  type WorkspaceSettings,
} from "@/lib/workspaceStore";
import {
  createNextSnapshot,
  type BriefSnapshot,
} from "@/lib/scopeVersioning";
import { AppShell, type AppPageId } from "@/components/AppShell";
import {
  AuditProgressCard,
  WorkspaceBootSplash,
} from "@/components/WorkspaceLoader";
import { PasteBox, type ExampleKey } from "@/components/PasteBox";
import { OriginalRequestPane, ReviewPanel } from "@/components/ReviewPanel";
import { QuestionList } from "@/components/QuestionList";
import { RecordReplyPanel } from "@/components/RecordReplyPanel";
import type { ConfirmedClientReply, ReplySource } from "@/lib/replyParser";
import { buildBriefDraft } from "@/lib/brief";
import { BriefEditor, formatBriefAsText } from "@/components/BriefEditor";
import { ItemDetailsDrawer } from "@/components/ItemDetailsDrawer";
import { ScopeVersionPanel } from "@/components/ScopeVersionPanel";
import { SpotlightTour, TOUR_STEPS } from "@/components/SpotlightTour";
import {
  ClientContactsView,
  SavedBriefsView,
  TeamWorkspaceView,
} from "@/components/WorkspacePages";
import {
  IntegrationsView,
  SettingsView,
} from "@/components/SettingsAndIntegrations";
import rawExamples from "../../../data/examples.json";
import { hasWorkspaceEntry } from "@/lib/landingGate";

const EXAMPLES: Record<ExampleKey, unknown> = rawExamples;

const PROJECT_LABELS: Record<AuditResult["projectType"], string> = {
  website: "Website",
  mobile_app: "Mobile app",
  logo_branding: "Logo & branding",
  social_media: "Social media campaign",
  general: "General project",
};

type WorkbenchTab = "review" | "brief" | "questions";
type MobileTab = "original" | WorkbenchTab;

function WorkspaceApp() {
  // Multi-page navigation & shell state
  const [activePage, setActivePage] = useState<AppPageId>("workbench");
  const [showSplash, setShowSplash] = useState(true);
  const [theme, setTheme] = useState<ThemeMode>("minimal");
  const [focusMode, setFocusMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [tourStep, setTourStep] = useState<number | null>(null);

  // Persisted browser-only workspace data
  const [savedBriefs, setSavedBriefs] = useState<SavedBriefEntry[]>([]);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [contacts, setContacts] = useState<ClientContact[]>([]);
  const [settings, setSettings] = useState<WorkspaceSettings>(DEFAULT_SETTINGS);
  const [scopeVersions, setScopeVersions] = useState<BriefSnapshot[]>([]);

  // Workbench input & active audit state
  const [inputText, setInputText] = useState("");
  const [isEditingInput, setIsEditingInput] = useState(false);
  const [clientName, setClientName] = useState("");
  const [outputLanguage, setOutputLanguage] =
    useState<OutputLanguage>("English");
  const [result, setResult] = useState<AuditResult | null>(null);
  const [liveQuestions, setLiveQuestions] = useState<AuditQuestion[]>([]);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});

  // Lifted brief editor state so switching tabs preserves edits
  const [draft, setDraft] = useState<BriefDraft | null>(null);
  const [deliverables, setDeliverables] = useState<DeliverableEntry[]>([]);
  const [exclusions, setExclusions] = useState("");
  const [notes, setNotes] = useState("");

  // Active tabs, quote spotlighting & keyboard details drawer
  const [activeTab, setActiveTab] = useState<WorkbenchTab>("review");
  const [mobileTab, setMobileTab] = useState<MobileTab>("review");
  const [activeQuoteId, setActiveQuoteId] = useState<string | null>(null);
  const [drawerItemId, setDrawerItemId] = useState<string | null>(null);
  const [pulseTick, setPulseTick] = useState(0);

  // Request lifecycle
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [pdfSaved, setPdfSaved] = useState(false);

  // Hydrate browser-only localStorage preferences after mount (no SSR mismatch)
  useEffect(() => {
    const timer = setTimeout(() => {
      const storedBriefs = loadSavedBriefs();
      const storedContacts = loadContacts();
      const storedSettings = loadWorkspaceSettings();

      setSavedBriefs(storedBriefs);
      setContacts(storedContacts);
      setSettings(storedSettings);
      setOutputLanguage(storedSettings.defaultOutputLanguage);

      if (!storedSettings.showSplashOnBoot) {
        setShowSplash(false);
      }

    }, 0);

    return () => clearTimeout(timer);
  }, []);

  // Apply data-theme attribute to <html> whenever theme changes
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  // Advance 3-stage pipeline loader while waiting on /api/analyze
  useEffect(() => {
    if (!isLoading) return;
    const t1 = setTimeout(() => setLoadingStage(1), 650);
    const t2 = setTimeout(() => setLoadingStage(2), 1400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isLoading]);

  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
  }, []);

  function handleThemeChange(next: ThemeMode) {
    setTheme(next);
    saveStoredTheme(next);
  }

  function hydrateResult(
    next: AuditResult,
    shouldPersist = false,
    existing?: SavedBriefEntry
  ) {
    let project = existing;
    setSaveFailed(false);
    if (shouldPersist) {
      const deliverableCompletion = next.brief.confirmedDeliverables.map(
        (text, index) => text === existing?.result.brief.confirmedDeliverables[index]
          ? existing.deliverableCompletion[index] : false
      );
      const nextVersions = createNextSnapshot(existing?.scopeVersions ?? [], {
        label: clientName.trim() || PROJECT_LABELS[next.projectType],
        sourceText: next.originalText,
        brief: next.brief,
        deliverables: next.brief.confirmedDeliverables.map((text, index) => ({
          text,
          completed: deliverableCompletion[index],
        })),
        items: next.items,
        exclusions: existing?.exclusions ?? "",
        notes: existing?.notes ?? "",
      });
      try {
        const name = clientName.trim() || "Walk-in Client";
        const updated = existing
          ? updateSavedBrief(existing.id, {
              clientName: name,
              result: next,
              deliverableCompletion,
              selectedAnswers: {},
              scopeVersions: nextVersions,
            })
          : createSavedBrief(next, name, undefined, nextVersions);
        project = updated[0];
        setSavedBriefs(updated);
      } catch {
        setSaveFailed(true);
      }
    }
    setProjectId(project?.id ?? null);
    setScopeVersions(project?.scopeVersions ?? []);
    setIsEditingInput(false);
    setSelectedAnswers(shouldPersist ? {} : project?.selectedAnswers ?? {});
    setResult(next);
    setLiveQuestions(next.questions);
    setDraft(next.brief);
    setDeliverables(
      next.brief.confirmedDeliverables.map((text, index) => ({
        text,
        completed: text === project?.result.brief.confirmedDeliverables[index]
          ? project.deliverableCompletion[index] : false,
      }))
    );
    setExclusions(project?.exclusions ?? "");
    setNotes(project?.notes ?? "");
    setActiveQuoteId(null);
    setDrawerItemId(null);
    setActiveTab("review");
    setMobileTab("review");

  }

  function handleLoadExample(key: ExampleKey) {
    const parsed = AuditResultSchema.safeParse(EXAMPLES[key]);
    if (!parsed.success) {
      setErrorMessage("Could not load sample data.");
      return;
    }
    setErrorMessage(null);
    setInputText(parsed.data.originalText);
    hydrateResult(parsed.data, true);
  }

  function handleNewRequest() {
    setActivePage("workbench");
    setProjectId(null);
    setSaveFailed(false);
    setScopeVersions([]);
    setInputText("");
    setIsEditingInput(false);
    setSelectedAnswers({});
    setResult(null);
    setLiveQuestions([]);
    setDraft(null);
    setDeliverables([]);
    setExclusions("");
    setNotes("");
    setActiveQuoteId(null);
    setDrawerItemId(null);
    setErrorMessage(null);
    setActiveTab("review");
    setMobileTab("review");
  }

  function handleHeaderAction() {
    setActivePage("workbench");
    if (result) {
      // Never wipe text: open the editor with their existing text intact
      setIsEditingInput(true);
    }
  }

  function handleResetBrief() {
    if (!result) return;
    setDraft(result.brief);
    setDeliverables(
      result.brief.confirmedDeliverables.map((text) => ({
        text,
        completed: false,
      }))
    );
    setExclusions("");
    setNotes("");
  }

  function handleSelectQuote(id: string | null) {
    setActiveQuoteId(id);
    setDrawerItemId(id);
    if (id) {
      setPulseTick((t) => t + 1);
    }
  }

  function handleUpdateAuditItem(
    id: string,
    patch: { label: string; why: string }
  ) {
    setResult((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        items: prev.items.map((item) =>
          item.id === id
            ? { ...item, label: patch.label, why: patch.why, note: patch.why }
            : item
        ),
      };
    });
  }

  function handleRemoveAuditItem(id: string) {
    setResult((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        items: prev.items.filter((item) => item.id !== id),
      };
    });
    if (activeQuoteId === id) setActiveQuoteId(null);
  }

  function handleApplyClientReply(
    confirmed: ConfirmedClientReply[],
    attachedNotes: Array<{
      text: string;
      quote: string;
      source: ReplySource;
      date: string;
    }>
  ) {
    if (!result) return;

    const confirmedByQuestion = new Map(
      confirmed.map((reply) => [reply.linkedItemId, reply])
    );
    const nextItems = result.items.map((item) => {
      const reply = confirmedByQuestion.get(item.id);
      if (!reply) return item;
      return {
        ...item,
        status: "Confirmed by client reply" as const,
        answer: reply.answer,
        source: reply.source,
        date: reply.date,
        replyQuote: reply.replyQuote,
        note: `Confirmed by client reply: ${reply.answer}`,
      };
    });
    const withNotes = nextItems.map((item) => {
      const note = attachedNotes.find((entry) => entry.quote === item.quote);
      return note ? { ...item, note: note.text } : item;
    });
    const nextBrief = buildBriefDraft(result.projectType, withNotes);
    setResult((prev) => (prev ? { ...prev, items: withNotes, brief: nextBrief } : prev));
    setDraft(nextBrief);
  }

  async function handleAnalyze() {
    const trimmed = inputText.trim();

    if (trimmed.length === 0) {
      setErrorMessage(
        "Paste, speak, or import a client message first, or try a sample above."
      );
      return;
    }
    if (trimmed.length < MIN_INPUT_CHARS) {
      setErrorMessage(
        "That message is too short to review. Paste at least a few words."
      );
      return;
    }
    if (trimmed.length > MAX_INPUT_CHARS) {
      setErrorMessage(
        `Please keep the request under ${MAX_INPUT_CHARS.toLocaleString()} characters.`
      );
      return;
    }

    setErrorMessage(null);
    setLoadingStage(0);
    setIsLoading(true);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed, outputLanguage }),
      });

      const data: unknown = await response.json();

      if (!response.ok) {
        const apiError =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof (data as { error: unknown }).error === "string"
            ? (data as { error: string }).error
            : "Review failed. Please try again.";
        setErrorMessage(apiError);
        return;
      }

      const parsed = AuditResultSchema.safeParse(data);
      if (!parsed.success) {
        setErrorMessage(
          "Received an unexpected response format from the server."
        );
        return;
      }

      hydrateResult(parsed.data, true, savedBriefs.find((entry) => entry.id === projectId));
    } catch {
      setErrorMessage(
        "Network error. Could not reach the server. Please retry."
      );
    } finally {
      setIsLoading(false);
      setLoadingStage(0);
    }
  }

  async function handleCopyCurrentBrief() {
    if (!draft) return;
    try {
      const syncedBrief: BriefDraft = {
        ...draft,
        confirmedDeliverables: deliverables.map((d) => d.text),
      };
      await navigator.clipboard.writeText(
        formatBriefAsText(
          syncedBrief,
          deliverables,
          exclusions,
          notes,
          liveQuestions
        )
      );
      setCopiedBrief(true);
      setTimeout(() => setCopiedBrief(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  function handleExportPdf() {
    if (!result || !draft) return;
    const syncedBrief: BriefDraft = {
      ...draft,
      confirmedDeliverables: deliverables.map((d) => d.text),
    };
    exportBriefToPdf({
      brief: syncedBrief,
      deliverables,
      questions: liveQuestions,
      items: result.items,
      originalText: result.originalText,
      exclusions,
      notes,
      detectedLanguage: result.detectedLanguage,
      outputLanguage: result.outputLanguage,
      selectedAnswers,
      clientName,
    });
    setPdfSaved(true);
    setTimeout(() => setPdfSaved(false), 2500);
  }

  function handleExportAgreedBriefPdf() {
    if (!result) return;
    exportAgreedBriefToPdf({
      projectTitle: PROJECT_LABELS[result.projectType] || "Project Brief",
      date: new Date().toISOString().slice(0, 10),
      version: "v1",
      agreedWithClient: result.items
        .filter((item) => item.status === "Confirmed by client reply" && item.answer)
        .map((item) => ({
          decision: item.label,
          answer: item.answer ?? "",
          source: item.source ?? "Entered by me after a call",
          date: item.date ?? new Date().toISOString().slice(0, 10),
          quote: item.replyQuote ?? item.quote ?? "",
        })),
      confirmedFromOriginal: result.items
        .filter(
          (item) =>
            (item.status === "Confirmed" ||
              item.status === "Confirmed by client reply") &&
            item.category !== "context"
        )
        .map((item) => ({ label: item.label, quote: item.quote ?? "" })),
      stillToBeConfirmed: result.items
        .filter((item) => item.status === "Missing" || item.status === "Unclear")
        .map((item) => item.label),
    });
  }

  function handleExportMarkdown() {
    if (!draft) return;
    const syncedBrief: BriefDraft = {
      ...draft,
      confirmedDeliverables: deliverables.map((d) => d.text),
    };
    const md = formatBriefAsText(
      syncedBrief,
      deliverables,
      exclusions,
      notes,
      liveQuestions
    );
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "briefready-project-brief.md";
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleOpenSavedBrief(entry: SavedBriefEntry) {
    setClientName(entry.clientName);
    setInputText(entry.result.originalText);
    setOutputLanguage(entry.result.outputLanguage);
    hydrateResult(entry.result, false, entry);
    setActivePage("workbench");
  }

  const confirmedCount = result
    ? result.items.filter(
        (i) =>
          (i.status === "Confirmed" ||
            i.status === "Confirmed by client reply") &&
          i.category !== "context"
      ).length
    : 0;
  const unclearCount = result
    ? result.items.filter((i) => i.status === "Unclear").length
    : 0;
  const missingCount = result
    ? result.items.filter((i) => i.status === "Missing").length
    : 0;

  const activeTourTarget =
    tourStep !== null && TOUR_STEPS[tourStep]
      ? TOUR_STEPS[tourStep].target
      : null;

  return (
    <>
      {showSplash && (
        <WorkspaceBootSplash onComplete={handleSplashComplete} />
      )}

      <AppShell
        activePage={activePage}
        onNavigate={setActivePage}
        savedCount={savedBriefs.length}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        theme={theme}
        onThemeChange={handleThemeChange}
        focusMode={focusMode}
        onToggleFocusMode={() => setFocusMode((f) => !f)}
        settings={settings}
        onNewRequest={handleHeaderAction}
        primaryActionLabel={
          activePage !== "workbench"
            ? "Back to Workbench"
            : result && !isEditingInput
              ? "Edit Request"
              : "Analyse Request"
        }
        onStartTour={() => {
          setActivePage("workbench");
          setFocusMode(false);
          setTourStep(0);
        }}
        tourTarget={activeTourTarget}
      >
        {/* PAGE 1: AUDIT WORKBENCH */}
        {activePage === "workbench" && (
          <div className="space-y-6">
            {saveFailed && (
              <p role="alert" className="text-sm text-red-600">
                This analysis could not be saved to this browser. It is still open in the workbench.
              </p>
            )}
            {/* Landing / Input View (also shown when re-editing existing text) */}
            {(!result || isEditingInput) && !isLoading && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="max-w-[72ch] space-y-2">
                    <h1 className="type-display">
                      {result
                        ? "Edit your client request."
                        : "Turn vague requests into verified project briefs."}
                    </h1>
                    <p className="type-body text-secondary">
                      {result
                        ? "Update or add details below, then click Review request to re-audit without losing your work."
                        : "Paste, speak, or import a client message to separate confirmed facts, unclear wording, and decisions not mentioned—with verbatim quotes and zero invented details."}
                    </p>
                  </div>

                  {result && (
                    <button
                      type="button"
                      onClick={() => setIsEditingInput(false)}
                      className="btn-secondary"
                    >
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      Back to results
                    </button>
                  )}
                </div>

                <PasteBox
                  value={inputText}
                  onChange={setInputText}
                  onAnalyze={handleAnalyze}
                  onLoadExample={handleLoadExample}
                  isLoading={isLoading}
                  loadingStage={loadingStage}
                  errorMessage={errorMessage}
                  outputLanguage={outputLanguage}
                  onOutputLanguageChange={setOutputLanguage}
                  onClear={handleNewRequest}
                  clientName={clientName}
                  onClientNameChange={setClientName}
                  isTourTarget={activeTourTarget === "pastebox"}
                />
              </div>
            )}

            {/* 3-Stage Live Audit Progress Card */}
            {isLoading && (
              <div className="py-10">
                <AuditProgressCard stage={loadingStage} />
              </div>
            )}

            {/* Results Workbench */}
            <div aria-live="polite">
              {result && draft && !isEditingInput && !isLoading && (
                <div
                  className={`animate-panel space-y-6 ${
                    activeTourTarget === "workbench" ? "tour-spotlight p-2" : ""
                  }`}
                >
                  {/* Summary Bar */}
                  <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-4">
                    <div className="space-y-1">
                      <h1 className="type-h1">
                        {PROJECT_LABELS[result.projectType]} brief
                        {clientName.trim() ? ` — ${clientName.trim()}` : ""}
                      </h1>
                      <p className="type-body text-secondary">
                        <span className="font-semibold text-confirmed-text">
                          {confirmedCount} confirmed
                        </span>
                        <span className="mx-2 text-muted">•</span>
                        <span className="font-semibold text-unclear-text">
                          {unclearCount} unclear
                        </span>
                        <span className="mx-2 text-muted">•</span>
                        <span className="font-semibold text-missing-text">
                          {missingCount} not mentioned
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <p className="type-small mr-2 text-muted">
                        {result.detectedLanguage} → {result.outputLanguage} •{" "}
                        <span className="uppercase">{result.mode}</span>
                      </p>
                      <button
                        type="button"
                        onClick={() => setIsEditingInput(true)}
                        className="btn-secondary !min-h-[36px] !px-3 !text-[13px]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit text &amp; re-run
                      </button>
                      <button
                        type="button"
                        onClick={handleNewRequest}
                        className="btn-ghost"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Start fresh
                      </button>
                    </div>
                  </div>

                  {/* Provider failover warning */}
                  {result.warning && (
                    <div
                      role="alert"
                      className="flex items-center gap-2 rounded-control border border-unclear-border bg-unclear-bg px-4 py-2.5 text-[13px] font-medium text-unclear-text"
                    >
                      <AlertCircle
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{result.warning}</span>
                    </div>
                  )}

                  {/* Mobile Tab Switcher (<768px) */}
                  <div
                    role="tablist"
                    aria-label="Mobile workbench views"
                    className="flex gap-1 overflow-x-auto border-b border-border md:hidden"
                  >
                    {(
                      [
                        { id: "original", label: "Original" },
                        { id: "review", label: "Review" },
                        { id: "brief", label: "Brief" },
                        {
                          id: "questions",
                          label: `Questions (${liveQuestions.length})`,
                        },
                      ] as const
                    ).map((tab) => {
                      const isSelected = mobileTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          role="tab"
                          type="button"
                          aria-selected={isSelected}
                          onClick={() => {
                            setMobileTab(tab.id);
                            if (tab.id !== "original") {
                              setActiveTab(tab.id);
                            }
                          }}
                          className={`workbench-tab min-h-[44px] shrink-0 rounded-control border border-border px-3 text-[14px] font-semibold shadow-sm transition-colors ${
                            isSelected
                              ? "border-brand text-brand"
                              : "border-transparent text-body hover:text-ink"
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Two-Pane Workbench */}
                  <div className="grid gap-6 md:grid-cols-12 md:items-start">
                    {/* Left Pane: Original Request */}
                    <div
                      className={`md:sticky md:top-20 md:col-span-5 ${
                        mobileTab === "original" ? "block" : "hidden md:block"
                      }`}
                    >
                      <OriginalRequestPane
                        originalText={result.originalText}
                        items={result.items}
                        activeId={activeQuoteId}
                        pulseTick={pulseTick}
                        onSelectItem={handleSelectQuote}
                      />
                    </div>

                    {/* Right Pane: Tabs + Sticky Action Bar */}
                    <div
                      className={`flex flex-col md:col-span-7 ${
                        mobileTab === "original" ? "hidden md:flex" : "flex"
                      }`}
                    >
                      <div
                        role="tablist"
                        aria-label="Audit workbench sections"
                        className="mb-6 hidden gap-2 border-b border-border md:flex"
                      >
                        {(
                          [
                            { id: "review", label: "Review" },
                            { id: "brief", label: "Brief" },
                            {
                              id: "questions",
                              label: `Questions (${liveQuestions.length})`,
                            },
                          ] as const
                        ).map((tab) => {
                          const isSelected = activeTab === tab.id;
                          return (
                            <button
                              key={tab.id}
                              role="tab"
                              type="button"
                              aria-selected={isSelected}
                              onClick={() => {
                                setActiveTab(tab.id);
                                setMobileTab(tab.id);
                              }}
                              className={`workbench-tab min-h-[44px] rounded-control border border-border px-4 text-[15px] font-semibold shadow-sm transition-colors ${
                                isSelected
                                  ? "border-brand text-brand"
                                  : "border-transparent text-body hover:text-ink"
                              }`}
                            >
                              {tab.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="pb-24">
                        {activeTab === "review" && (
                          <div className="space-y-6">
                            <RecordReplyPanel
                              questions={liveQuestions.map((q, index) => ({
                                n: index + 1,
                                question: q.question,
                                options: q.options,
                                linkedItemId:
                                  q.linkedItemId ??
                                  result.items.find(
                                    (item) => item.id === `missing-${q.decisionKey}`
                                  )?.id,
                              }))}
                              onApply={handleApplyClientReply}
                            />
                            <ReviewPanel
                              items={result.items}
                              activeId={activeQuoteId}
                              onSelectItem={(id) => handleSelectQuote(id)}
                            />
                          </div>
                        )}

                        {activeTab === "brief" && (
                          <BriefEditor
                            draft={draft}
                            onDraftChange={setDraft}
                            deliverables={deliverables}
                            onDeliverablesChange={setDeliverables}
                            exclusions={exclusions}
                            onExclusionsChange={setExclusions}
                            notes={notes}
                            onNotesChange={setNotes}
                            items={result.items}
                            onReset={handleResetBrief}
                          />
                        )}

                        {activeTab === "questions" && (
                          <QuestionList
                            questions={liveQuestions}
                            onChange={setLiveQuestions}
                            selectedAnswers={selectedAnswers}
                            onSelectedAnswersChange={setSelectedAnswers}
                          />
                        )}
                      </div>

                      {/* Sticky Bottom Action Bar */}
                      <div className="sticky bottom-3 z-10 mt-auto flex flex-col gap-2 rounded-card border border-border bg-surface p-3 shadow-[var(--shadow-popover)] sm:flex-row sm:items-center sm:justify-end">
                        <button
                          type="button"
                          onClick={handleCopyCurrentBrief}
                          className="btn-secondary w-full sm:w-auto"
                        >
                          {copiedBrief ? (
                            <>
                              <Check
                                className="h-4 w-4 text-confirmed-text"
                                aria-hidden="true"
                              />
                              Brief copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-4 w-4" aria-hidden="true" />
                              Copy brief
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={handleExportPdf}
                          className="btn-primary w-full sm:w-auto"
                        >
                          {pdfSaved ? (
                            <>
                              <Check className="h-4 w-4" aria-hidden="true" />
                              PDF downloaded
                            </>
                          ) : (
                            <>
                              <FileDown
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                              Export PDF
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={handleExportAgreedBriefPdf}
                          className="btn-secondary w-full rounded-pill sm:w-auto"
                        >
                          Agreed Brief (PDF)
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* PAGE 2: SAVED BRIEFS */}
        {activePage === "saved" && (
          <SavedBriefsView
            entries={savedBriefs}
            onEntriesChange={setSavedBriefs}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onOpenBrief={handleOpenSavedBrief}
            onGoToWorkbench={handleNewRequest}
          />
        )}

        {/* PAGE 3: CLIENT CONTACTS */}
        {activePage === "contacts" && (
          <ClientContactsView
            contacts={contacts}
            onContactsChange={setContacts}
            onStartAuditForClient={(label) => {
              handleNewRequest();
              setClientName(label);
            }}
          />
        )}

        {/* PAGE 4: TEAM WORKSPACE (SCOPE-CHANGE DIFF) */}
        {activePage === "team" && (
          <div className="space-y-6">
            <ScopeVersionPanel
              key={scopeVersions.length}
              versions={scopeVersions}
              onRestoreVersion={(snapshot) => {
                setInputText(snapshot.sourceText);
                setResult(null);
                setDraft(null);
                setActivePage("workbench");
              }}
            />
            <TeamWorkspaceView
              baselineText={result?.originalText ?? inputText}
              onSendRevisedToWorkbench={(revised) => {
                setInputText(revised);
                setResult(null);
                setActivePage("workbench");
              }}
            />
          </div>
        )}

        {/* PAGE 5: INTEGRATIONS & EXPORT HUB */}
        {activePage === "integrations" && (
          <IntegrationsView
            savedBriefs={savedBriefs}
            hasActiveBrief={Boolean(result && draft)}
            onImportTextToWorkbench={(text) => {
              setProjectId(null);
              setScopeVersions([]);
              setSaveFailed(false);
              setInputText(text.slice(0, MAX_INPUT_CHARS));
              setResult(null);
              setActivePage("workbench");
            }}
            onExportCurrentPdf={handleExportPdf}
            onExportCurrentMarkdown={handleExportMarkdown}
          />
        )}

        {/* PAGE 6: SETTINGS & ACCOUNT */}
        {activePage === "settings" && (
          <SettingsView
            settings={settings}
            onSettingsChange={(next) => {
              setSettings(next);
              setOutputLanguage(next.defaultOutputLanguage);
            }}
            theme={theme}
            onThemeChange={handleThemeChange}
            savedCount={savedBriefs.length}
            onClearHistory={() => setSavedBriefs([])}
            onPreviewSplash={() => setShowSplash(true)}
          />
        )}
      </AppShell>

      {/* Keyboard-Accessible Item Details Side Panel */}
      {result && (
        <ItemDetailsDrawer
          items={result.items}
          activeId={drawerItemId}
          questions={liveQuestions}
          onSelectId={(id) => {
            setDrawerItemId(id);
            if (id) {
              setActiveQuoteId(id);
              setPulseTick((t) => t + 1);
            }
          }}
          onUpdateItem={handleUpdateAuditItem}
          onRemoveItem={handleRemoveAuditItem}
        />
      )}

      {/* Opt-in Interactive Spotlight Tour */}
      <SpotlightTour stepIndex={tourStep} onStepChange={setTourStep} />
    </>
  );
}

export default function HomePage() {
  const router = useRouter();
  const workspaceAllowed = hasWorkspaceEntry();

  useEffect(() => {
    if (!hasWorkspaceEntry()) {
      router.replace("/");
    }
  }, [router]);

  if (!workspaceAllowed) return null;
  return <WorkspaceApp />;
}
