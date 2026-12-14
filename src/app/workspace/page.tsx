"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
import { latestRequest } from "@/lib/latestRequest";
import {
  clearExportFeedbackTimer,
  downloadTextFile,
  runExportWithFeedback,
  type ExportFeedback,
} from "@/lib/exportFeedback";
import { MAX_INPUT_CHARS, MIN_INPUT_CHARS } from "@/lib/constants";
import {
  exportAgreedBriefToPdf,
  exportBriefToPdf,
} from "@/lib/pdfExport";
import {
  DEFAULT_SETTINGS,
  loadContacts,
  loadSavedBriefs,
  resolveActiveSavedProject,
  loadActiveProjectId,
  clearActiveProjectId,
  setActiveProjectId,
  saveProjectAndActivate,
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
  appendDistinctReplyNotes,
  projectDeliverables,
  updateSavedBrief,
  saveStoredTheme,
  loadStoredTheme,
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
import { deriveExclusions, isExplicitExclusion } from "@/lib/exclusions";
import { BriefEditor, formatBriefAsText } from "@/components/BriefEditor";
import { ItemDetailsDrawer } from "@/components/ItemDetailsDrawer";
import { ScopeReview } from "@/components/ScopeReview";
import { versionLabel } from "@/lib/scopeWorkflow";
import { SpotlightTour } from "@/components/SpotlightTour";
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

const EXAMPLES: Record<ExampleKey, unknown> = rawExamples;

const PROJECT_LABELS: Record<AuditResult["projectType"], string> = {
  website: "Website",
  mobile_app: "Mobile app",
  logo_branding: "Logo & branding",
  social_media: "Social media campaign",
  general: "General project",
};

const stages = ["Requirements", "Clarify", "Changes", "Brief"] as const;
type WorkbenchTab = typeof stages[number];

function WorkspaceApp() {
  // Multi-page navigation & shell state
  const [activePage, setActivePage] = useState<AppPageId>("workbench");
  const [showSplash, setShowSplash] = useState(true);
  const [theme, setTheme] = useState<ThemeMode>("minimal");
  const [searchQuery, setSearchQuery] = useState("");

  // Persisted browser-only workspace data
  const [savedBriefs, setSavedBriefs] = useState<SavedBriefEntry[]>([]);
  const [project, setProject] = useState<SavedBriefEntry | null>(null);
  const pendingInsert = useRef(false);
  const requestGeneration = useRef(0);
  const [saveFailed, setSaveFailed] = useState(false);
  const [contacts, setContacts] = useState<ClientContact[]>([]);
  const [settings, setSettings] = useState<WorkspaceSettings>(DEFAULT_SETTINGS);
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
  const canonicalClientDecisions = project?.decisions.map((decision) => {
    const question = project.result.questions.find((q) => q.id === decision.questionId) ??
      project.sentQuestions.flatMap((snapshot) => snapshot.questions).find((q) => q.id === decision.questionId);
    return {
      decision: question?.question ?? "Recorded client decision",
      answer: decision.answer,
      source: decision.source,
      date: decision.date || "Not recorded",
      quote: decision.replyQuote,
    };
  }) ?? [];
  const canonicalDecisionItemIds = new Set(project ? [
    ...project.result.questions,
    ...project.sentQuestions.flatMap((snapshot) => snapshot.questions),
  ].filter((question) => project.decisions.some((decision) => decision.questionId === question.id))
    .map((question) => question.linkedItemId).filter((id): id is string => Boolean(id)) : []);
  const legacyClientDecisions = project?.result.items
    .filter((item) => item.status === "Confirmed by client reply" && item.answer?.trim() && !canonicalDecisionItemIds.has(item.id))
    .map((item) => ({
      decision: item.label,
      answer: item.answer ?? "",
      source: item.source ?? "Source not recorded",
      date: item.date ?? "Not recorded",
      quote: item.replyQuote,
    })) ?? [];
  const confirmedClientDecisions = [...canonicalClientDecisions, ...legacyClientDecisions];

  const [activeTab, setActiveTab] = useState<WorkbenchTab>("Requirements");
  const [activeQuoteId, setActiveQuoteId] = useState<string | null>(null);
  const [drawerItemId, setDrawerItemId] = useState<string | null>(null);
  const [pulseTick, setPulseTick] = useState(0);

  // Request lifecycle
  const [isLoading, setIsLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [requestValidationError, setRequestValidationError] = useState<string | null>(null);
  const [copiedBrief, setCopiedBrief] = useState(false);
  const [exportFeedback, setExportFeedback] = useState<ExportFeedback>(null);
  const exportFeedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => clearExportFeedbackTimer(exportFeedbackTimer), []);

  // Hydrate browser-only localStorage preferences after mount (no SSR mismatch)
  useEffect(() => {
    const timer = setTimeout(() => {
      const storedBriefs = loadSavedBriefs();
      const activeProject = resolveActiveSavedProject(storedBriefs);
      const storedContacts = loadContacts();
      const storedSettings = loadWorkspaceSettings();

      setSavedBriefs(storedBriefs);
      setProject(activeProject);
      setInputText(activeProject?.result.originalText ?? "");
      setContacts(storedContacts);
      setSettings(storedSettings);
      setTheme(loadStoredTheme() ?? "minimal");
      setOutputLanguage(activeProject?.result.outputLanguage ?? storedSettings.defaultOutputLanguage);

      if (!storedSettings.showSplashOnBoot) {
        setShowSplash(false);
      }

    }, 0);

    const generation = requestGeneration;
    return () => { generation.current++; clearTimeout(timer); };
  }, []);

  // Apply data-theme attribute to <html> whenever theme changes
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => () => {
    document.documentElement.removeAttribute("data-theme");
  }, []);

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
      const entries = saveProjectAndActivate(next.id, () => pendingInsert.current
        ? insertProjectRecord(next)
        : updateSavedBrief(next.id, next, undefined, savedBriefs.find(entry => entry.id === next.id)));
      pendingInsert.current = false;
      setSavedBriefs(entries);
      setProject(entries.find((entry) => entry.id === next.id) ?? next);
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
    setActiveTab("Requirements");

  }

  function handleLoadExample(key: ExampleKey) {
    if (!canLeaveProject()) return;
    requestGeneration.current++;
    setIsLoading(false);
    setRequestValidationError(null);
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
    clearActiveProjectId();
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
    setRequestValidationError(null);
    setActiveTab("Requirements");
  }

  function handleRequestTextChange(next: string) {
    setRequestValidationError(null);
    setInputText(next);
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
      if (!entry || loadActiveProjectId() === entry.id) clearActiveProjectId();
      if (closing) resetEditor();
      setSavedBriefs(entries);
    } catch {
      window.alert("Could not delete projects. Check browser storage permissions and try again.");
    }
  }

  function previewImport(text: string, notice = "") {
    if (!handleNewRequest()) return;
    if (!project) setNewClientName(newClientName);
    handleRequestTextChange(text);
    setImportNotice(notice);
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
    const nextNotes = appendDistinctReplyNotes(outcome.project.notes, attachedNotes.map((note) => note.text));
    if (outcome.recorded === 0 && nextNotes === outcome.project.notes) {
      return { ...outcome, saved: true };
    }
    const next = { ...outcome.project, notes: nextNotes };
    return { ...outcome, saved: saveProject(next) };
  }

  async function handleAnalyze() {
    const trimmed = inputText.trim();

    if (trimmed.length === 0) {
      setRequestValidationError(
        "Paste, speak, or import a client message first, or try a sample above."
      );
      return;
    }
    if (trimmed.length < MIN_INPUT_CHARS) {
      setRequestValidationError(
        "That message is too short to review. Paste at least a few words."
      );
      return;
    }
    if (trimmed.length > MAX_INPUT_CHARS) {
      setRequestValidationError(
        `Please keep the request under ${MAX_INPUT_CHARS.toLocaleString()} characters.`
      );
      return;
    }

    setRequestValidationError(null);
    setErrorMessage(null);
    if (!canLeaveProject()) return;
    if (project && !window.confirm("Analyze as a separate project? Your current saved brief and decisions will be kept.")) return;
    setLoadingStage(0);
    setIsLoading(true);

    await latestRequest(requestGeneration, async () => {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(35000),
        body: JSON.stringify({ text: trimmed, outputLanguage }),
      });

      const data: unknown = await response.json();
      return { response, data };
    }, ({ response, data }) => {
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
    }, () => {
      setErrorMessage("Network error. Could not reach the server. Please retry.");
    }, () => {
      setIsLoading(false);
      setLoadingStage(0);
    });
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
          liveQuestions,
          confirmedClientDecisions
        )
      );
      setCopiedBrief(true);
      setTimeout(() => setCopiedBrief(false), 2000);
    } catch {
      setCopiedBrief(false);
      window.alert("Clipboard unavailable. Copy the brief manually.");
    }
  }

  function runExport(action: () => void | boolean, successMessage: string) {
    runExportWithFeedback(action, setExportFeedback, exportFeedbackTimer, successMessage);
  }

  function handleExportPdf(): boolean {
    if (!result || !draft) return false;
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
      confirmedClientDecisions,
    });
    return true;
  }

  

  function handleExportAgreedBriefPdf(): boolean {
    if (!result || !project) return false;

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
      ],
      confirmedClientDecisions,

      confirmedFromOriginal: result.items
        .filter(
          (item) =>
            item.status === "Confirmed" &&
            !isExplicitExclusion(item) &&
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
    return true;
  }


  function handleExportMarkdown(): boolean {
    if (!draft) return false;
    const md = documentVersion + "\n\n" + formatBriefAsText(
      draft,
      deliverables,
      exclusions,
      notes,
      liveQuestions,
      confirmedClientDecisions
    );
    downloadTextFile("briefready-project-brief.md", md, "text/markdown;charset=utf-8");
    return true;
  }

  function handleOpenSavedBrief(entry: SavedBriefEntry) {
  if (!canLeaveProject()) return;
  setImportNotice("");

  requestGeneration.current++;
  pendingInsert.current = false;

  setSaveFailed(false);
  setErrorMessage(null);
  setRequestValidationError(null);
  setIsLoading(false);
  setLoadingStage(0);

  setProject(entry);
  setActiveProjectId(entry.id);
  setIsEditingInput(false);
  setActiveQuoteId(null);
  setDrawerItemId(null);

  handleRequestTextChange(entry.result.originalText);
  setOutputLanguage(entry.result.outputLanguage);

  setActiveTab("Requirements");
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

  function selectStage(stage: WorkbenchTab) {
    setDrawerItemId(null);
    setActiveTab(stage);
    document.getElementById("stage-" + stage)?.focus();
  }

  return (
    <>
      {showSplash && (
        <WorkspaceBootSplash onComplete={handleSplashComplete} />
      )}

      <AppShell
        activePage={activePage}
        onNavigate={page => {
          if (page !== "workbench") { requestGeneration.current++; setIsLoading(false); }
          setActivePage(page);
        }}
        savedCount={savedBriefs.length}
        theme={theme}
      >
        {exportFeedback && (
          <p
            role={exportFeedback.kind === "error" ? "alert" : "status"}
            aria-live={exportFeedback.kind === "error" ? "assertive" : "polite"}
            aria-atomic="true"
            className={`mb-4 rounded-control border px-3 py-2 text-sm ${
              exportFeedback.kind === "error"
                ? "border-missing-border bg-missing-bg text-missing-text"
                : "border-border bg-surface-subtle text-secondary"
            }`}
          >
            {exportFeedback.message}
          </p>
        )}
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
                        ? "Reviewing revised text starts a separate project. Use Changes for a follow-up to this project."
                        : "Paste, dictate or import a request. Review the evidence and flag questions for your client."}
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
                  onChange={text => { setImportNotice(""); handleRequestTextChange(text); }}
                  onAnalyze={handleAnalyze}
                  onLoadExample={handleLoadExample}
                  isLoading={isLoading}
                  loadingStage={loadingStage}
                  errorMessage={errorMessage}
                  requestValidationError={requestValidationError}
                  outputLanguage={outputLanguage}
                  onOutputLanguageChange={setOutputLanguage}
                  onClear={handleNewRequest}
                  clientName={clientName}
                  onClientNameChange={(name) => project ? saveProject({ ...project, clientName: name }) : setNewClientName(name)}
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
              {result && draft && project && !isEditingInput && !isLoading && (
                <div key={project.id} className="space-y-5">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1 basis-64">
                      <h1 className="type-h2 break-words">{clientName.trim() || project.title} · {PROJECT_LABELS[result.projectType]}</h1>
                      {clientName.trim() && <p className="type-small truncate text-secondary" title={project.title}>{project.title}</p>}
                      <p className="type-small mt-1 text-secondary">
                        {documentVersion} · <span role="status" className={saveFailed ? "text-missing-text" : "text-confirmed-text"}>
                          {saveFailed ? "Unsaved changes" : "Saved in this browser"}
                        </span>
                      </p>
                    </div>
                    <button type="button" onClick={() => setIsEditingInput(true)} className="btn-secondary">
                      <Pencil className="h-4 w-4" aria-hidden="true" /> Edit request
                    </button>
                    <button type="button" onClick={handleNewRequest} className="btn-ghost">
                      <RotateCcw className="h-4 w-4" aria-hidden="true" /> New project
                    </button>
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
                  <div role="tablist" aria-label="Project stages" className="grid grid-cols-2 gap-1 rounded-control bg-surface p-1 sm:grid-cols-4">
                    {stages.map((stage, index) => (
                      <button type="button" key={stage} id={"stage-" + stage} role="tab"
                        aria-selected={stage === activeTab} tabIndex={stage === activeTab ? 0 : -1}
                        aria-controls={"panel-" + stage} onClick={() => selectStage(stage)}
                        onKeyDown={event => {
                          const target = event.key === "ArrowRight" ? index + 1 : event.key === "ArrowLeft" ? index - 1 :
                            event.key === "Home" ? 0 : event.key === "End" ? stages.length - 1 : null;
                          if (target === null) return;
                          event.preventDefault();
                          selectStage(stages[(target + stages.length) % stages.length]);
                        }}
                        className={"min-h-11 rounded-control px-1 text-sm font-semibold " + (activeTab === stage
                          ? "bg-brand text-brand-contrast" : "text-secondary hover:bg-surface-subtle")}>
                        {stage}
                      </button>
                    ))}
                  </div>

                  <section role="tabpanel" id="panel-Requirements" aria-labelledby="stage-Requirements" hidden={activeTab !== "Requirements"}>
                    <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
                      <span className="text-confirmed-text">{confirmedCount} confirmed</span>
                      <span className="text-unclear-text">{unclearCount} unclear</span>
                      <span className="text-missing-text">{missingCount} missing</span>
                      <span className="text-secondary">{result.mode === "rule-only" ? "Language unverified" : result.detectedLanguage} → {result.outputLanguage} · {result.mode}</span>
                      <button type="button" className="btn-primary sm:ml-auto" onClick={() => selectStage("Clarify")}>
                        {liveQuestions.length ? "Clarify questions (" + liveQuestions.length + ")" : "Review replies"}
                      </button>
                    </div>
                    <div className="grid items-start gap-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                      <OriginalRequestPane
                        originalText={result.originalText}
                        items={result.items}
                        activeId={activeQuoteId}
                        pulseTick={pulseTick}
                        onSelectItem={handleSelectQuote}
                      />
                      <ReviewPanel
                        items={result.items}
                        activeId={activeQuoteId}
                        onSelectItem={(id) => handleSelectQuote(id)}
                      />
                    </div>
                  </section>

                  <section role="tabpanel" id="panel-Clarify" aria-labelledby="stage-Clarify" hidden={activeTab !== "Clarify"} className="space-y-5">
                    <QuestionList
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
                    <RecordReplyPanel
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
                  </section>

                  <section role="tabpanel" id="panel-Changes" aria-labelledby="stage-Changes" hidden={activeTab !== "Changes"} className="space-y-5">
                  {project && <ScopeReview key={project.id} project={project} disabled={saveFailed}
                    save={next => {
                      if (saveFailed || next.id !== project.id) throw new Error("Project unavailable.");
                      const entries = updateSavedBrief(project.id, next, undefined, project);
                      setSavedBriefs(entries);
                      setProject(entries[0]);
                    }} />}
                    <details className="rounded-control bg-surface p-4">
                      <summary className="cursor-pointer font-medium">Compare two messages line by line</summary>
                      <TeamWorkspaceView
                        baselineText={result?.originalText ?? inputText}
                        onSendRevisedToWorkbench={(revised) => {
                          setImportNotice("");
                          handleRequestTextChange(revised);
                          setIsEditingInput(true);
                          setActivePage("workbench");
                        }}
                      />
                    </details>
                  </section>

                  <section role="tabpanel" id="panel-Brief" aria-labelledby="stage-Brief" hidden={activeTab !== "Brief"}>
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
                      confirmedClientDecisions={confirmedClientDecisions}
                      onReset={handleResetBrief}
                    />
                    <div className="mt-4 flex flex-wrap justify-end gap-2">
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
                          onClick={() => runExport(handleExportPdf, "PDF download requested.")}
                          className="btn-primary w-full sm:w-auto"
                        >
                          <FileDown className="h-4 w-4" aria-hidden="true" />
                          Export PDF
                        </button>

                        <button
                          type="button"
                          onClick={() => runExport(handleExportAgreedBriefPdf, "Agreed PDF download requested.")}
                          className="btn-secondary w-full rounded-pill sm:w-auto"
                        >
                          Agreed Brief (PDF)
                        </button>

                      <button type="button" className="btn-secondary w-full sm:w-auto" onClick={() => runExport(handleExportMarkdown, "Markdown download requested.")}>Export Markdown</button>
                    </div>
                  </section>
                </div>
              )}
            </div>
          </div>
        )}

        {activePage === "saved" && (
          <div className="space-y-6">
            <SavedBriefsView
              entries={savedBriefs}
              onDelete={removeProjects}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onOpenBrief={handleOpenSavedBrief}
              onGoToWorkbench={handleNewRequest}
            />
            <details className="rounded-control bg-surface p-4">
              <summary className="cursor-pointer font-medium">Client contacts</summary>
              <ClientContactsView
                contacts={contacts}
                onContactsChange={setContacts}
                onStartAuditForClient={(label) => {
                  if (handleNewRequest()) setNewClientName(label);
                }}
              />
            </details>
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
            onExportCurrentPdf={() => runExport(handleExportPdf, "PDF download requested.")}
            onExportCurrentMarkdown={() => runExport(handleExportMarkdown, "Markdown download requested.")}
          />
        )}

        {/* PAGE 6: SETTINGS & ACCOUNT */}
        {activePage === "settings" && (
          <div className="space-y-5">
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
          <SpotlightTour />
          </div>
        )}
      </AppShell>

      {/* Keyboard-Accessible Item Details Side Panel */}
      {result && activePage === "workbench" && activeTab === "Requirements" && !isEditingInput && (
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

    </>
  );
}

export default function HomePage() {
  return <WorkspaceApp />;
}
