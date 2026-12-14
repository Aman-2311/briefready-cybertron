"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
  type AuditResult,
  type OutputLanguage,
} from "@/lib/schema";
import { MAX_INPUT_CHARS, MIN_INPUT_CHARS } from "@/lib/constants";
import {
  exportAgreedBriefToPdf,
  exportBriefToPdf,
} from "@/lib/pdfExport";
import {
  DEFAULT_SETTINGS,
  loadContacts,
  loadSavedBriefs,
  clearSavedBriefs,
  deleteSavedBrief,
  loadWorkspaceSettings,
  newProjectRecord,
  insertProjectRecord,
  replaceDeliverables,
  withAuditItems,
  unresolvedQuestions,
  questionSnapshot,
  recordQuestionDecisions,
  projectDeliverables,
  updateSavedBrief,
  saveStoredTheme,
  type ClientContact,
  type SavedBriefEntry,
  type ThemeMode,
  type WorkspaceSettings,
} from "@/lib/workspaceStore";
import {
  createNextSnapshot,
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
import { deriveExclusions } from "@/lib/exclusions";
import { BriefEditor, formatBriefAsText } from "@/components/BriefEditor";
import { ItemDetailsDrawer } from "@/components/ItemDetailsDrawer";
import { ScopeVersionPanel } from "@/components/ScopeVersionPanel";
import { ScopeReview } from "@/components/ScopeReview";
import { history, versionLabel } from "@/lib/scopeWorkflow";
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
  const [project, setProject] = useState<SavedBriefEntry | null>(null);
  const pendingInsert = useRef(false);
  const requestGeneration = useRef(0);
  const [saveFailed, setSaveFailed] = useState(false);
  const [contacts, setContacts] = useState<ClientContact[]>([]);
  const [settings, setSettings] = useState<WorkspaceSettings>(DEFAULT_SETTINGS);
  const scopeVersions = project ? history(project) : [];
  const documentVersion = project ? versionLabel(project, saveFailed) : "Draft";

  // Workbench input & active audit state
  const [inputText, setInputText] = useState("");
  const [draftSequence, setDraftSequence] = useState(0);
  const [importNotice, setImportNotice] = useState("");
  const [isEditingInput, setIsEditingInput] = useState(false);
  const [newClientName, setNewClientName] = useState("");
  const clientName = project?.clientName ?? newClientName;
  const [outputLanguage, setOutputLanguage] =
    useState<OutputLanguage>("English");
  const result = project?.result ?? null;
  const draft = result?.brief ?? null;
  const liveQuestions = project ? unresolvedQuestions(project) : [];
  const deliverables = project ? projectDeliverables(project) : [];
  const selectedAnswers = project?.selectedAnswers ?? {};
  const exclusions = project?.exclusions ?? "";
  const notes = project?.notes ?? "";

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

  function saveProject(next: SavedBriefEntry): boolean {
    setProject(next);
    try {
      const entries = pendingInsert.current
        ? insertProjectRecord(next)
        : updateSavedBrief(next.id, next, undefined, savedBriefs.find(entry => entry.id === next.id));
      pendingInsert.current = false;
      setSavedBriefs(entries);
      setProject(entries[0]);
      setSaveFailed(false);
      return true;
    } catch {
      setSaveFailed(true);
      return false;
    }
  }

  useEffect(() => {
    if (!saveFailed) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveFailed]);

  function canLeaveProject() {
    return !saveFailed || window.confirm("Discard the changes that could not be saved?");
  }

  function startAnalysis(next: AuditResult) {
    const versions = createNextSnapshot([], {
      label:
        clientName.trim() ||
        PROJECT_LABELS[next.projectType],

      sourceText: next.originalText,
      brief: next.brief,
      items: next.items,

      deliverables:
        next.brief.confirmedDeliverables.map((text) => ({
          text,
          completed: false,
        })),

      exclusions: deriveExclusions(next.items),
      notes: "",
    });
    pendingInsert.current = true;
    saveProject(newProjectRecord(next, clientName, versions));
    setIsEditingInput(false);
    setActiveQuoteId(null);
    setDrawerItemId(null);
    setActiveTab("review");
    setMobileTab("review");

  }

  function handleLoadExample(key: ExampleKey) {
    if (!canLeaveProject()) return;
    requestGeneration.current++;
    const parsed = AuditResultSchema.safeParse(EXAMPLES[key]);
    if (!parsed.success) {
      setErrorMessage("Could not load sample data.");
      return;
    }
    setErrorMessage(null);
    setInputText(parsed.data.originalText);
    startAnalysis(parsed.data);
  }

  function resetEditor() {
    setDraftSequence(n => n + 1);
    setImportNotice("");
    setIsLoading(false);
    setProject(null);
    setNewClientName("");
    requestGeneration.current++;
    setSaveFailed(false);
    setInputText("");
    setIsEditingInput(false);
    setActiveQuoteId(null);
    setDrawerItemId(null);
    setErrorMessage(null);
    setActiveTab("review");
    setMobileTab("review");
  }

  function handleNewRequest() {
    if (!canLeaveProject()) return false;
    resetEditor();
    setActivePage("workbench");
    return true;
  }

  function refreshProjects(entries: SavedBriefEntry[]) {
    setSavedBriefs(entries);
    if (!project) return;
    const current = entries.find(entry => entry.id === project.id);
    if (!current) resetEditor();
    else setProject(current);
  }

  function removeProjects(entry?: SavedBriefEntry) {
    const target = entry ? "“" + entry.title + "”" : "all saved projects";
    const closing = project && (!entry || entry.id === project.id);
    if (!window.confirm("Permanently delete " + target + " from this browser, including decisions, approvals and version history?" +
      (closing && saveFailed ? " Unsaved project edits will also be lost." : "") + " This cannot be undone.")) return;
    try {
      const entries = entry ? deleteSavedBrief(entry.id) : clearSavedBriefs();
      if (closing) resetEditor();
      setSavedBriefs(entries);
    } catch {
      window.alert("Could not delete projects. Check browser storage permissions and try again.");
    }
  }

  function previewImport(text: string, notice = "") {
    if (!handleNewRequest()) return;
    if (!project) setNewClientName(newClientName);
    setInputText(text);
    setImportNotice(notice);
  }

  function handleHeaderAction() {
    setActivePage("workbench");
    if (result) {
      // Never wipe text: open the editor with their existing text intact
      setIsEditingInput(true);
    }
  }

  function handleResetBrief() {
    if (!project) return;
    const brief = buildBriefDraft(
      project.result.projectType,
      project.result.items
    );

    saveProject({
      ...project,

      result: {
        ...project.result,
        brief,
      },

      deliverableCompletion:
        brief.confirmedDeliverables.map(() => false),
    });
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
    if (!project) return;
    const items = project.result.items.map((item) => item.id === id
      ? { ...item, ...patch, note: patch.why } : item);
    saveProject(withAuditItems(project, items));
  }

  function handleRemoveAuditItem(id: string) {
    if (!project) return;
    const items = project.result.items.filter((item) => item.id !== id);
    saveProject(withAuditItems(project, items));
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
    if (!project) return { recorded: 0, conflicts: 0, saved: false };
    const outcome = recordQuestionDecisions(project, confirmed);
    const next = { ...outcome.project, notes: [
      outcome.project.notes, ...attachedNotes.map((note) => note.text),
    ].filter(Boolean).join("\n") };
    return { ...outcome, saved: saveProject(next) };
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
    if (!canLeaveProject()) return;
    if (project && !window.confirm("Analyze as a separate project? Your current saved brief and decisions will be kept.")) return;
    const generation = ++requestGeneration.current;
    setLoadingStage(0);
    setIsLoading(true);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed, outputLanguage }),
      });

      const data: unknown = await response.json();
      if (generation !== requestGeneration.current) return;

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

      startAnalysis(parsed.data);
    } catch {
      if (generation !== requestGeneration.current) return;
      setErrorMessage(
        "Network error. Could not reach the server. Please retry."
      );
    } finally {
      if (generation === requestGeneration.current) {
        setIsLoading(false);
        setLoadingStage(0);
      }
    }
  }

  async function handleCopyCurrentBrief() {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(
        documentVersion + "\n\n" + formatBriefAsText(
          draft,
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
    exportBriefToPdf({
      version: documentVersion,
      brief: draft,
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
    if (!result || !project) return;

    const recordedDecisions = project.decisions.map(
      (decision) => {
        const question = result.questions.find(
          (q) => q.id === decision.questionId
        );

        const historicalQuestion = project.sentQuestions
          .flatMap((snapshot) => snapshot.questions)
          .find((q) => q.id === decision.questionId);

        return {
          decision:
            question?.question ??
            historicalQuestion?.question ??
            "Recorded client decision",
          answer: decision.answer,
          source: decision.source,
          date: decision.date || "Not recorded",
          quote: decision.replyQuote,
        };
      }
    );

    const recordedQuestionIds = new Set(
      project.decisions.map(
        (decision) => decision.questionId
      )
    );

    const recordedItemIds = new Set(
      [
        ...result.questions,
        ...project.sentQuestions.flatMap(
          (snapshot) => snapshot.questions
        ),
      ]
        .filter((q) => recordedQuestionIds.has(q.id))
        .map((q) => q.linkedItemId)
        .filter(Boolean)
    );

    const legacyDecisions = result.items
      .filter(
        (item) =>
          item.status === "Confirmed by client reply" &&
          Boolean(item.answer?.trim()) &&
          !recordedItemIds.has(item.id)
      )
      .map((item) => ({
        decision: item.label,
        answer: item.answer ?? "",
        source: item.source ?? "Source not recorded",
        date: item.date ?? "Not recorded",
        quote: item.replyQuote,
      }));

    const openItemIds = new Set(
      liveQuestions
        .map((question) => question.linkedItemId)
        .filter(Boolean)
    );

    const outstandingItems = result.items
      .filter(
        (item) =>
          (item.status === "Missing" ||
            item.status === "Unclear") &&
          !openItemIds.has(item.id)
      )
      .map((item) => item.label);

    exportAgreedBriefToPdf({
      projectTitle:
        PROJECT_LABELS[result.projectType] ||
        "Project Brief",

      date: new Date().toISOString().slice(0, 10),

      version: documentVersion,

      agreedWithClient: [
        ...project.proposals.flatMap(({ approval }) => approval ? [{
          decision: "Scope changes v" + approval.version,
          answer: approval.request, source: approval.source, date: approval.date, quote: approval.evidence,
        }] : []),
        ...recordedDecisions,
        ...legacyDecisions,
      ],

      confirmedFromOriginal: result.items
        .filter(
          (item) =>
            item.status === "Confirmed" &&
            item.category !== "context" &&
            Boolean(item.quote?.trim())
        )
        .map((item) => ({
          label: item.label,
          quote: item.quote ?? "",
        })),

      stillToBeConfirmed: [
        ...new Set([
          ...outstandingItems,
          ...liveQuestions.map(
            (question) => question.question
          ),
        ]),
      ],
      exclusions: project.exclusions,
    });
  }


  function handleExportMarkdown() {
    if (!draft) return;
    const md = documentVersion + "\n\n" + formatBriefAsText(
      draft,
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
  if (!canLeaveProject()) return;
  setImportNotice("");

  requestGeneration.current++;
  pendingInsert.current = false;

  setSaveFailed(false);
  setErrorMessage(null);
  setIsLoading(false);
  setLoadingStage(0);

  setProject(entry);
  setIsEditingInput(false);
  setActiveQuoteId(null);
  setDrawerItemId(null);

  setInputText(entry.result.originalText);
  setOutputLanguage(entry.result.outputLanguage);

  setActiveTab("review");
  setMobileTab("review");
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
                Changes could not be saved to this browser.{" "}
                <button type="button" onClick={() => project && saveProject(project)}>Retry save</button>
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
                  key={project?.id ?? "draft-" + draftSequence}
                  onImport={previewImport}
                  importNotice={importNotice}
                  value={inputText}
                  onChange={text => { setImportNotice(""); setInputText(text); }}
                  onAnalyze={handleAnalyze}
                  onLoadExample={handleLoadExample}
                  isLoading={isLoading}
                  loadingStage={loadingStage}
                  errorMessage={errorMessage}
                  outputLanguage={outputLanguage}
                  onOutputLanguageChange={setOutputLanguage}
                  onClear={handleNewRequest}
                  clientName={clientName}
                  onClientNameChange={(name) => project ? saveProject({ ...project, clientName: name }) : setNewClientName(name)}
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
                        {result.mode === "rule-only" ? "Language unverified" : result.detectedLanguage} → {result.outputLanguage} •{" "}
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

                  {project && <ScopeReview key={project.id} project={project} disabled={saveFailed}
                    save={next => {
                      if (saveFailed || next.id !== project.id) throw new Error("Project unavailable.");
                      const entries = updateSavedBrief(project.id, next, undefined, project);
                      setSavedBriefs(entries);
                      setProject(entries[0]);
                    }} />}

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
                              key={project?.id}
                              snapshots={project?.sentQuestions ?? []}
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
                            onDraftChange={(brief) => project && saveProject({ ...project, result: { ...project.result, brief } })}
                            deliverables={deliverables}
                            onDeliverablesChange={(rows) => project && saveProject(replaceDeliverables(project, rows))}
                            exclusions={exclusions}
                            onExclusionsChange={(exclusions) => project && saveProject({ ...project, exclusions })}
                            notes={notes}
                            onNotesChange={(notes) => project && saveProject({ ...project, notes })}
                            items={result.items}
                            onReset={handleResetBrief}
                          />
                        )}

                        {activeTab === "questions" && (
                          <QuestionList
                            key={project?.id}
                            onPrepareSend={(questions) => {
                              if (!project) return false;
                              const snapshot = questionSnapshot(questions);
                              const exists = project.sentQuestions.some((sent) =>
                                JSON.stringify(sent) === JSON.stringify(snapshot));
                              return saveProject({ ...project, sentQuestions: exists
                                ? project.sentQuestions : [...project.sentQuestions, snapshot] });
                            }}
                            questions={liveQuestions}
                            onChange={(questions) => project && saveProject({ ...project, result: {
                              ...project.result, questions: [
                                ...project.result.questions.filter((q) => !liveQuestions.some((open) => open.id === q.id)),
                                ...questions,
                              ],
                            } })}
                            selectedAnswers={selectedAnswers}
                            onSelectedAnswersChange={(selectedAnswers) => project && saveProject({ ...project, selectedAnswers })}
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
            onDelete={removeProjects}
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
              if (handleNewRequest()) setNewClientName(label);
            }}
          />
        )}

        {/* PAGE 4: TEAM WORKSPACE (SCOPE-CHANGE DIFF) */}
        {activePage === "team" && (
          <div className="space-y-6">
            <ScopeVersionPanel
              key={scopeVersions.length}
              versions={scopeVersions}
            />
            <TeamWorkspaceView
              baselineText={result?.originalText ?? inputText}
              onSendRevisedToWorkbench={(revised) => {
                setImportNotice("");
                setInputText(revised);
                setIsEditingInput(true);
                setActivePage("workbench");
              }}
            />
          </div>
        )}

        {/* PAGE 5: INTEGRATIONS & EXPORT HUB */}
        {activePage === "integrations" && (
          <IntegrationsView
            onRestored={refreshProjects}
            restoreBlocked={saveFailed || isLoading}
            key={project?.id ?? "draft"}
            savedBriefs={savedBriefs}
            hasActiveBrief={Boolean(result && draft)}
            onImportTextToWorkbench={previewImport}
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
            onClearHistory={() => removeProjects()}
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
