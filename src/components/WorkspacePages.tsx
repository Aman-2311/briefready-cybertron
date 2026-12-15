"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  FilePlus2,
  GitCompare,
  MessageSquare,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import type { AuditResult } from "@/lib/schema";
import { detectVagueWords } from "@/lib/vague";
import { runPrescan } from "@/lib/prescan";
import { versionLabel } from "@/lib/scopeWorkflow";
import {
  deleteContact,
  saveContact,
  type ClientContact,
  type SavedBriefEntry,
} from "@/lib/workspaceStore";

const PROJECT_BADGE: Record<AuditResult["projectType"], string> = {
  website: "Website",
  mobile_app: "Mobile app",
  logo_branding: "Logo & branding",
  social_media: "Social media",
  general: "General",
};

interface SavedBriefsViewProps {
  entries: SavedBriefEntry[];
  onDelete: (entry?: SavedBriefEntry) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenBrief: (entry: SavedBriefEntry) => void;
  onGoToWorkbench: () => void;
}

export function SavedBriefsView({
  entries,
  onDelete,
  searchQuery,
  onSearchChange,
  onOpenBrief,
  onGoToWorkbench,
}: SavedBriefsViewProps) {
  const [typeFilter, setTypeFilter] = useState<string>("all");

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((item) => {
      if (typeFilter !== "all" && item.projectType !== typeFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.clientName.toLowerCase().includes(q) ||
        item.result.originalText.toLowerCase().includes(q)
      );
    });
  }, [entries, searchQuery, typeFilter]);

  return (
    <section
      aria-label="Projects"
      className="animate-panel space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="type-h1 flex items-center gap-2">
            <Bookmark className="h-5 w-5 text-brand" aria-hidden="true" />
            Projects ({filtered.length})
          </h1>
          <p className="type-small mt-0.5 text-secondary">
            Reopen a project saved in this browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {entries.length > 0 && (
            <button
              type="button"
              onClick={() => onDelete()}
              className="btn-secondary !min-h-[36px] !px-3 !text-[13px] !text-missing-text hover:!bg-missing-bg"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear all
            </button>
          )}
          <button
            type="button"
            onClick={onGoToWorkbench}
            className="btn-primary !min-h-[36px] !px-3.5 !text-[13px]"
          >
            <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
            New project
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-card border border-border bg-surface p-3.5">
        <div className="relative basis-full sm:min-w-[200px] sm:flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search projects"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search projects"
            className="h-9 w-full rounded-control border border-border bg-page pl-9 pr-3 text-[13px] text-body"
          />
        </div>

        <select
          aria-label="Filter by project type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-9 w-full sm:w-auto rounded-control border border-border-strong bg-surface px-3 text-[13px] font-medium text-ink"
        >
          <option value="all">All project types</option>
          <option value="website">Website</option>
          <option value="mobile_app">Mobile app</option>
          <option value="logo_branding">Logo &amp; branding</option>
          <option value="social_media">Social media</option>
          <option value="general">General</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-card border border-border bg-surface p-8 text-center">
          <Bookmark className="mx-auto mb-3 h-8 w-8 text-brand" aria-hidden="true" />
          <p className="type-h3">{entries.length ? "No matching projects" : "Your projects will appear here"}</p>
          <p className="type-small mx-auto mt-1 max-w-[44ch] text-secondary">
            {entries.length
              ? "Try another search or select all project types."
              : "Review a request in Workbench to save your first project in this browser."}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((entry) => (
            <li
              key={entry.id}
              className="project-card rounded-card border border-border bg-surface p-4 transition-colors hover:border-border-strong"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 basis-64 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-pill border border-border bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand">
                      {PROJECT_BADGE[entry.projectType]}
                    </span>
                    <span className="text-[12px] font-semibold text-ink">
                      {entry.clientName}
                    </span>
                    <span className="text-[12px] text-muted">
                      Saved {new Date(entry.savedAt).toLocaleDateString()}
                    </span>
                    <span className="rounded-pill bg-surface-subtle px-3 py-1 text-xs font-semibold text-ink">
                      {versionLabel(entry)}
                    </span>
                  </div>

                  <p className="type-h3 break-words text-ink">
                    {entry.title}
                  </p>

                  <p className="type-small text-secondary">
                    <span className="font-semibold text-confirmed-text">
                      {entry.confirmedCount} confirmed
                    </span>
                    <span className="mx-1.5 text-muted">•</span>
                    <span className="font-semibold text-unclear-text">
                      {entry.unclearCount} unclear
                    </span>
                    <span className="mx-1.5 text-muted">•</span>
                    <span className="font-semibold text-missing-text">
                      {entry.missingCount} not mentioned
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenBrief(entry)}
                    className="btn-secondary !min-h-[36px] !px-3 !text-[13px]"
                  >
                    Open project
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(entry)}
                    aria-label={`Delete saved brief ${entry.title}`}
                    className="btn-icon hover:text-missing-text"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

interface ClientContactsViewProps {
  contacts: ClientContact[];
  onContactsChange: (next: ClientContact[]) => void;
  onStartAuditForClient: (clientLabel: string) => void;
}

export function ClientContactsView({
  contacts,
  onContactsChange,
  onStartAuditForClient,
}: ClientContactsViewProps) {
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [channel, setChannel] = useState<ClientContact["channel"]>("WhatsApp");
  const [notes, setNotes] = useState("");

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return;
    try {
    const next = saveContact({
      name: cleanName,
      company: company.trim() || "Independent Client",
      channel,
      notes: notes.trim() || "Scope intake in progress",
    });
    onContactsChange(next);
    setName("");
    setCompany("");
    setNotes("");
    } catch { window.alert("Contact could not be saved."); }
  }

  return (
    <section
      aria-label="Client contacts directory"
      className="animate-panel space-y-6"
    >
      <div>
        <h2 className="type-h3 flex items-center gap-2">
          <Users className="h-5 w-5 text-brand" aria-hidden="true" />
          Client Contacts ({contacts.length})
        </h2>
        <p className="type-small mt-0.5 text-secondary">
          Keep track of clients and preferred intake channels locally in your
          browser.
        </p>
      </div>

      {/* Add Contact Card */}
      <form
        onSubmit={handleAdd}
        className="space-y-3 rounded-card border border-border bg-surface p-5"
      >
        <h2 className="type-h3 flex items-center gap-1.5">
          <UserPlus className="h-4 w-4 text-brand" aria-hidden="true" />
          Add client contact
        </h2>

        <div className="grid gap-3 sm:grid-cols-12">
          <div className="sm:col-span-4">
            <label
              htmlFor="contact-name"
              className="type-label mb-1 block text-secondary"
            >
              Client name
            </label>
            <input
              id="contact-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ananya Deshmukh"
              className="min-h-[40px] w-full rounded-control border border-border-strong bg-page px-3 text-[14px] text-body"
            />
          </div>

          <div className="sm:col-span-4">
            <label
              htmlFor="contact-company"
              className="type-label mb-1 block text-secondary"
            >
              Business / Brand
            </label>
            <input
              id="contact-company"
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="e.g. Kothrud Artisanal Bakery"
              className="min-h-[40px] w-full rounded-control border border-border-strong bg-page px-3 text-[14px] text-body"
            />
          </div>

          <div className="sm:col-span-4">
            <label
              htmlFor="contact-channel"
              className="type-label mb-1 block text-secondary"
            >
              Primary channel
            </label>
            <select
              id="contact-channel"
              value={channel}
              onChange={(e) =>
                setChannel(e.target.value as ClientContact["channel"])
              }
              className="min-h-[40px] w-full rounded-control border border-border-strong bg-page px-3 text-[14px] text-ink"
            >
              <option value="WhatsApp">WhatsApp</option>
              <option value="Email">Email</option>
              <option value="Call">Call / Voice</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label
              htmlFor="contact-notes"
              className="type-label mb-1 block text-secondary"
            >
              Scope notes
            </label>
            <input
              id="contact-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Wants menu + festival launch, budget not fixed yet"
              className="min-h-[40px] w-full rounded-control border border-border-strong bg-page px-3 text-[14px] text-body"
            />
          </div>

          <button type="button" onClick={handleAdd} className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Save contact
          </button>
        </div>
      </form>

      {/* Contacts List */}
      {contacts.length === 0 ? (
        <p className="type-small rounded-card border border-border bg-surface p-5 text-secondary">
          No client contacts saved yet. Add one above to tag audits faster.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {contacts.map((c) => (
            <li
              key={c.id}
              className="flex flex-col justify-between gap-3 rounded-card border border-border bg-surface p-4"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="type-h3">{c.name}</h3>
                  <span className="inline-flex items-center gap-1 rounded-pill border border-border bg-surface-subtle px-2.5 py-0.5 text-xs font-semibold text-secondary">
                    {c.channel === "WhatsApp" ? (
                      <MessageSquare className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Phone className="h-3 w-3" aria-hidden="true" />
                    )}
                    {c.channel}
                  </span>
                </div>
                <p className="text-[13px] font-medium text-brand">
                  {c.company}
                </p>
                <p className="type-small text-secondary">{c.notes}</p>
              </div>

              <div className="flex items-center justify-between border-t border-border pt-3">
                <button
                  type="button"
                  onClick={() =>
                    onStartAuditForClient(`${c.name} (${c.company})`)
                  }
                  className="btn-ghost !px-2"
                >
                  Audit request for client
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => { try { onContactsChange(deleteContact(c.id)); } catch { window.alert("Contact could not be deleted."); } }}
                  aria-label={`Remove contact ${c.name}`}
                  className="btn-icon hover:text-missing-text"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

interface TeamWorkspaceViewProps {
  baselineText: string;
  onSendRevisedToWorkbench: (revisedText: string) => void;
}

export function TeamWorkspaceView({
  baselineText,
  onSendRevisedToWorkbench,
}: TeamWorkspaceViewProps) {
  const [beforeText, setBeforeText] = useState(baselineText);
  const [afterText, setAfterText] = useState("");

  const diffReport = useMemo(() => {
    const beforeLines = beforeText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const afterLines = afterText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const beforeSet = new Set(beforeLines.map((l) => l.toLowerCase()));
    const afterSet = new Set(afterLines.map((l) => l.toLowerCase()));

    const addedLines = afterLines.filter(
      (l) => !beforeSet.has(l.toLowerCase())
    );
    const removedLines = beforeLines.filter(
      (l) => !afterSet.has(l.toLowerCase())
    );

    const newVague = detectVagueWords(afterText);
    const afterPrescan = runPrescan(afterText);

    return {
      addedLines,
      removedLines,
      newVague,
      facts: afterPrescan.facts,
      tensions: afterPrescan.tensions,
    };
  }, [beforeText, afterText]);

  return (
    <section
      aria-label="Message comparison"
      className="animate-panel space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="type-h3 flex items-center gap-2">
            <GitCompare className="h-5 w-5 text-brand" aria-hidden="true" />
            Message comparison
          </h2>
          <p className="type-small mt-0.5 text-secondary">
            This compares text only. A missing line does not remove a requirement from your project.
          </p>
        </div>

        {afterText.trim().length > 0 && (
          <button
            type="button"
            onClick={() => onSendRevisedToWorkbench(afterText.trim())}
            className="btn-primary"
          >
            Edit as a new request
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2 rounded-card border border-border bg-surface p-4">
          <label
            htmlFor="diff-before"
            className="type-label block text-secondary"
          >
            Earlier / Baseline Request
          </label>
          <textarea
            id="diff-before"
            rows={6}
            value={beforeText}
            onChange={(e) => setBeforeText(e.target.value)}
            placeholder="Paste the initial client message or earlier brief..."
            className="type-mono-quote w-full rounded-control border border-border-strong bg-page p-3 text-body"
          />
        </div>

        <div className="space-y-2 rounded-card border border-border bg-surface p-4">
          <label
            htmlFor="diff-after"
            className="type-label block text-secondary"
          >
            New / Follow-Up Message
          </label>
          <textarea
            id="diff-after"
            rows={6}
            value={afterText}
            onChange={(e) => setAfterText(e.target.value)}
            placeholder="Paste a new WhatsApp follow-up or scope change from the client..."
            className="type-mono-quote w-full rounded-control border border-border-strong bg-page p-3 text-body"
          />
        </div>
      </div>

      {/* Diff Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-card border border-border bg-surface p-4">
          <h2 className="type-label mb-2 flex items-center gap-1.5 text-confirmed-text">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Added lines ({diffReport.addedLines.length})
          </h2>
          {diffReport.addedLines.length === 0 ? (
            <p className="type-small text-muted">No new lines detected yet.</p>
          ) : (
            <ul className="space-y-1.5 text-[13px] text-body">
              {diffReport.addedLines.map((line, i) => (
                <li
                  key={i}
                  className="rounded-control bg-confirmed-bg px-2.5 py-1.5 text-confirmed-text"
                >
                  + {line}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-card border border-border bg-surface p-4">
          <h2 className="type-label mb-2 text-missing-text">
            Removed lines ({diffReport.removedLines.length})
          </h2>
          {diffReport.removedLines.length === 0 ? (
            <p className="type-small text-muted">No removed lines.</p>
          ) : (
            <ul className="space-y-1.5 text-[13px] text-body">
              {diffReport.removedLines.map((line, i) => (
                <li
                  key={i}
                  className="rounded-control bg-missing-bg px-2.5 py-1.5 text-missing-text"
                >
                  − {line}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-card border border-border bg-surface p-4">
          <h2 className="type-label mb-2 text-unclear-text">
            Vague phrases &amp; facts in update
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {diffReport.newVague.map((v, i) => (
              <span
                key={`${v.term}-${i}`}
                className="rounded-pill border border-unclear-border bg-unclear-bg px-2.5 py-0.5 text-[12px] font-semibold text-unclear-text"
              >
                Vague: &ldquo;{v.term}&rdquo;
              </span>
            ))}
            {diffReport.facts.map((f, i) => (
              <span
                key={`${f.quote}-${i}`}
                className="rounded-pill border border-confirmed-border bg-confirmed-bg px-2.5 py-0.5 text-[12px] font-semibold text-confirmed-text"
              >
                {f.kind === "money" ? `Budget: ${f.quote}` : `Date: ${f.quote}`}
              </span>
            ))}
            {diffReport.newVague.length === 0 &&
              diffReport.facts.length === 0 && (
                <p className="type-small text-muted">
                  Paste an update on the right to scan changes.
                </p>
              )}
          </div>
        </div>
      </div>
    </section>
  );
}
