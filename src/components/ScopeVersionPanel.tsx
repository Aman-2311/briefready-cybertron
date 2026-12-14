"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  GitBranch,
  MinusCircle,
  PencilLine,
  PlusCircle,
} from "lucide-react";
import {
  compareBriefSnapshots, expansionCovered, type ExpansionApprovals,
  type BriefSnapshot,
  type ScopeChangeKind,
} from "@/lib/scopeVersioning";

interface ScopeVersionPanelProps {
  versions: BriefSnapshot[];
  approvals: ExpansionApprovals;
}

const BADGE_STYLE: Record<
  ScopeChangeKind,
  { label: string; className: string; icon: typeof PlusCircle }
> = {
  added: {
    label: "Added",
    className:
      "border-confirmed-border bg-confirmed-bg text-confirmed-text",
    icon: PlusCircle,
  },
  modified: {
    label: "Modified",
    className:
      "border-unclear-border bg-unclear-bg text-unclear-text",
    icon: PencilLine,
  },
  removed: {
    label: "Removed",
    className:
      "border-missing-border bg-missing-bg text-missing-text",
    icon: MinusCircle,
  },
};

export function ScopeVersionPanel({
  versions, approvals,
}: ScopeVersionPanelProps) {
  const [selectedToIdx, setSelectedToIdx] = useState<number>(
    Math.max(0, versions.length - 1)
  );
  const [selectedFromIdx, setSelectedFromIdx] = useState<number>(
    Math.max(0, versions.length - 2)
  );
  const [filterKind, setFilterKind] = useState<"all" | ScopeChangeKind>("all");

  const safeToIdx = Math.min(selectedToIdx, Math.max(0, versions.length - 1));
  const safeFromIdx = Math.min(
    selectedFromIdx,
    Math.max(0, safeToIdx - 1)
  );

  const report = useMemo(() => {
    if (versions.length < 2) return null;
    const fromSnap = versions[safeFromIdx];
    const toSnap = versions[safeToIdx];
    if (!fromSnap || !toSnap || fromSnap.version === toSnap.version) {
      return null;
    }
    return compareBriefSnapshots(fromSnap, toSnap);
  }, [versions, safeFromIdx, safeToIdx]);

  if (versions.length === 0) {
    return (
      <div className="rounded-card border border-border bg-surface p-5 text-[13px] text-secondary">
        No brief versions saved yet. Run an audit to record <strong>v1</strong>.
      </div>
    );
  }

  const covered = report && expansionCovered(report, versions, approvals);
  const filteredChanges =
    report?.changes.filter((c) =>
      filterKind === "all" ? true : c.kind === filterKind
    ) ?? [];

  return (
    <section
      aria-label="Version history and scope change tracker"
      className="space-y-4 rounded-card border border-border bg-surface p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="type-h3 flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-brand" aria-hidden="true" />
            Version history
          </h2>
          <p className="type-small text-secondary">
            View saved versions or compare two snapshots. Viewing a version leaves the current brief unchanged.
          </p>
        </div>

        <span className="rounded-pill border border-border bg-surface-subtle px-3 py-1 text-[12px] font-semibold text-ink">
          {versions.length} version{versions.length === 1 ? "" : "s"} recorded
        </span>
      </div>

      {/* Version Timeline List */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {versions.map((ver) => (
          <div
            key={`${ver.version}-${ver.createdAt}`}
            className="min-w-0 space-y-2 rounded-control bg-page px-3 py-2.5"
          >
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-ink">
                v{ver.version} — {ver.label}
              </p>
              <p className="text-xs text-muted">
                {new Date(ver.createdAt).toLocaleString()} •{" "}
                {ver.deliverables.length} deliverable(s)
              </p>
            </div>
            <details className="min-w-0 text-xs">
              <summary className="cursor-pointer">View</summary>
              <div className="space-y-2 whitespace-pre-wrap break-words py-2">
                <p>{ver.brief.summary}</p>
                {ver.deliverables.map((row, index) => <p key={index}>{row.text}</p>)}
                <p>Budget · {ver.brief.budget}</p>
                <p>Deadline · {ver.brief.timeline}</p>
                <p>{ver.brief.clientResponsibilities.join("\n")}</p>
                <p>Exclusions · {ver.exclusions || "None recorded"}</p>
                <p>{ver.notes}</p>
              </div>
            </details>
          </div>
        ))}
      </div>

      {/* Version-to-Version Comparison */}
      {versions.length >= 2 && report ? (
        <div className="space-y-3 border-t border-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="grid w-full min-w-0 grid-cols-2 items-end gap-3 text-sm sm:max-w-sm">
              <label className="min-w-0 max-w-full text-secondary">
                From{" "}
                <select
                  value={safeFromIdx}
                  aria-label="Earlier version"
                  onChange={(e) => setSelectedFromIdx(Number(e.target.value))}
                  className="block max-w-full rounded-control border border-border-strong bg-page px-2 py-1 text-ink"
                >
                  {versions.map((v, i) => (
                    <option key={v.version} value={i}>
                      Version {v.version}
                    </option>
                  ))}
                </select>
              </label>
              <label className="min-w-0 max-w-full text-secondary">
                To{" "}
                <select
                  value={safeToIdx}
                  aria-label="Later version"
                  onChange={(e) => setSelectedToIdx(Number(e.target.value))}
                  className="block max-w-full rounded-control border border-border-strong bg-page px-2 py-1 text-ink"
                >
                  {versions.map((v, i) => (
                    <option key={v.version} value={i}>
                      Version {v.version}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(["all", "added", "modified", "removed"] as const).map(
                (tab) => (
                  <button
                    key={tab}
                    type="button"
                    aria-pressed={filterKind === tab}
                    onClick={() => setFilterKind(tab)}
                    className={`rounded-pill border px-2.5 py-0.5 text-[12px] font-medium capitalize ${
                      filterKind === tab
                        ? "border-brand bg-brand-tint text-brand"
                        : "border-border bg-page text-secondary hover:text-ink"
                    }`}
                  >
                    {tab}
                  </button>
                )
              )}
            </div>
          </div>

          {covered ? (
            <p className="rounded-control border border-confirmed-border bg-confirmed-bg px-3.5 py-2 text-sm text-confirmed-text">
              Scope expanded between v{report.fromVersion} and v{report.toVersion}. Client approval recorded for the expansion.
            </p>
          ) : report.scopeCreepWarning && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-control border border-unclear-border bg-unclear-bg px-3.5 py-2 text-[13px] font-medium text-unclear-text"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              Potential scope creep detected between v{report.fromVersion} and v
              {report.toVersion} — review added/modified items and confirm
              timeline or budget impact with the client.
            </div>
          )}

          <div className="flex flex-wrap gap-3 text-[12px] text-secondary">
            <span>
              <strong>+{report.addedCount}</strong> added
            </span>
            <span>
              <strong>~{report.modifiedCount}</strong> modified
            </span>
            <span>
              <strong>-{report.removedCount}</strong> removed
            </span>
          </div>

          {filteredChanges.length === 0 ? (
            <p className="rounded-control border border-border bg-page px-3.5 py-3 text-[13px] text-muted">
              No {filterKind === "all" ? "" : `${filterKind} `}scope changes
              detected between these two versions.
            </p>
          ) : (
            <ul className="space-y-2">
              {filteredChanges.map((change) => {
                const meta = BADGE_STYLE[change.kind];
                const Icon = meta.icon;
                return (
                  <li
                    key={change.id}
                    className="rounded-control border border-border bg-page p-3 text-[13px]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        {meta.label} • {change.area}
                      </span>
                      {change.isPotentialScopeCreep && (
                        <span className={covered ? "text-xs text-secondary" : "text-xs font-semibold text-unclear-text"}>
                          {covered ? "Approved expansion" : "Scope creep check"}
                        </span>
                      )}
                    </div>

                    <p className="mt-1.5 font-medium text-ink">
                      {change.summary}
                    </p>

                    {change.previousValue && (
                      <p className="mt-1 text-sm tabular-nums text-secondary">
                        Before: {change.previousValue}
                      </p>
                    )}
                    {change.currentValue && (
                      <p className="mt-1 text-sm tabular-nums text-confirmed-text">
                        Now: {change.currentValue}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : (
        <p className="text-[12px] text-muted">
          Record client approval for a proposed change to create the next version for comparison.
        </p>
      )}
    </section>
  );
}
