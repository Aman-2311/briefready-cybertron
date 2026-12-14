"use client";

import { useEffect, useId, useLayoutEffect, useState, useSyncExternalStore } from "react";
import type { SavedBriefEntry as Project } from "@/lib/workspaceStore";
import { blocked, unresolvedInstructions } from "@/lib/scopeEvidence";
import { accepted, approve, canRequest, resumeProposal, confirmBaseline, history, recordedScopeApprovals, receiveProposal, requestText,
  review, scopeBaseline } from "@/lib/scopeWorkflow";
import { guardInput } from "@/lib/guard";
import { ScopeSession } from "@/lib/scopeSession";
import { ScopeVersionPanel } from "./ScopeVersionPanel";

const field = "mt-1 block w-full rounded-control border border-border bg-page p-2 text-ink";
const card = "space-y-3 rounded-control border border-border bg-surface p-4";
type Props = { project: Project; disabled: boolean; save: (next: Project) => void };

function baselineKey(project: Project) {
  try { return JSON.stringify(scopeBaseline(project)); }
  catch { return null; }
}

export function ScopeReview({ project, disabled, save }: Props) {
  const fieldIdPrefix = useId().replace(/:/g, "");
  const messageId = `${fieldIdPrefix}-scope-message`;
  const feeId = `${fieldIdPrefix}-scope-fee`;
  const timelineId = `${fieldIdPrefix}-scope-timeline`;
  const approvalSourceId = `${fieldIdPrefix}-approval-source`;
  const approvalDateId = `${fieldIdPrefix}-approval-date`;
  const approvalEvidenceId = `${fieldIdPrefix}-approval-evidence`;
  const approvalConfirmedId = `${fieldIdPrefix}-approval-confirmed`;
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [session] = useState(() => new ScopeSession());
  const { busy, activeId } = useSyncExternalStore(session.subscribe, session.snapshot, session.snapshot);
  useLayoutEffect(() => () => {
    if (session.snapshot().busy) session.suspend();
  }, [session, project, disabled]);
  const proposal = project.proposals[0];
  const open = proposal && !proposal.approval && activeId === proposal.proposalId && !busy && !disabled;
  // Review-only edits should not unmount the focused fee or timeline input.
  const validationKey = open && JSON.stringify([baselineKey(project), project.confirmedBaseline,
    proposal.proposalId, proposal.projectId, proposal.message, proposal.version, proposal.fingerprint,
    proposal.changes, proposal.unchanged]);
  const [checked, setChecked] = useState<{ validationKey: typeof validationKey; valid: boolean }>();
  useEffect(() => {
    if (!open) return;
    let current = true;
    resumeProposal(project, proposal.proposalId)
      .then(() => {
        if (current) setChecked({ validationKey, valid: true });
      }).catch(() => {
        if (current) setChecked({ validationKey, valid: false });
      });
    return () => { current = false; };
  }, [open, project, proposal, validationKey]);
  const stale = checked && checked.validationKey === validationKey && !checked.valid;
  const chosen = proposal ? accepted(proposal) : [];
  const valid = open && checked && checked.validationKey === validationKey && checked.valid;
  const ready = valid && canRequest(proposal);
  const saveError = "Save failed. Check browser storage or reopen the project if it changed. Nothing was applied.";

  function persist(next: Project, success = "") {
    try {
      save(next);
      setNotice(success);
    } catch {
      session.suspend();
      setNotice(saveError);
    }
  }

  async function run(task: () => Promise<Project>, success: string) {
    if (disabled || session.snapshot().busy) return;
    setNotice("");
    try {
      const saved = await session.run(project, task, next => {
        try { save(next); } catch { throw new Error(saveError); }
      });
      if (saved) setNotice(success);
      return saved;
    } catch (error) {
      setNotice(error instanceof Error && error.name === "Error" ? error.message :
        "Could not verify the response. Check the project and try again.");
    }
  }

  function analyze() {
    void run(async () => {
      const input = guardInput(message);
      if (!input.ok) throw new Error(input.error);
      const response = await fetch("/api/scope-analysis", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseline: scopeBaseline(project), message: input.cleanText }),
        signal: AbortSignal.timeout(35000),
      });
      if (!response.ok) throw new Error("Analysis unavailable. Check the message and retry.");
      return receiveProposal(project, input.cleanText, await response.json());
    }, "Proposal saved for review.");
  }

  function apply(data: FormData) {
    if (!ready || session.snapshot().activeId !== proposal.proposalId) return;
    void run(() => approve(project, proposal.proposalId, {
      confirmed: data.has("confirmed") as true, date: String(data.get("date")),
      source: String(data.get("source")), evidence: String(data.get("evidence")),
    }), "Client approval saved and new version created.");
  }

  return <div className="min-w-0 space-y-4 break-words text-sm text-ink">
    <h2 className="type-h3">Review scope changes</h2>
    {disabled && <p role="alert">Save this project before continuing.</p>}
    <fieldset disabled={busy || disabled} className="min-w-0 space-y-4">
      {!project.confirmedBaseline ? <>
        <p>Review the current brief first. Confirming it sets your comparison baseline. Client approval requires separate evidence.</p>
        <button type="button" className="btn-secondary" onClick={() => persist(confirmBaseline(project), "Baseline saved.")}>Confirm current baseline</button>
      </> : <>
        <label htmlFor={messageId} className="block">New client message
          <textarea id={messageId} className={field} rows={3} value={message} onChange={e => {
            session.edit(e.target.value, proposal?.message ?? "");
            setMessage(e.target.value);
            setNotice("");
          }} />
        </label>
        <button type="button" className={open ? "btn-secondary" : "btn-primary"} onClick={analyze}>{busy ? "Working…" : "Analyze scope changes"}</button>
      </>}
      {open && <div className="space-y-4" key={proposal.proposalId}>
        <p className="whitespace-pre-wrap">Review against v{proposal.version} · {proposal.message}</p>
        {stale && <p role="alert" className="text-missing-text">This proposal no longer matches the project. Analyze the message again before approval.</p>}
        {valid && <>
        {unresolvedInstructions(proposal).map((text, i) => <p key={i} role="alert">
          Unresolved instruction · “{text}”. Clarify with the client and analyze the complete revised message.
        </p>)}
        {proposal.reviewRequired && <p role="alert" className="text-unclear-text">Review required. Some instructions may be unclear or missing. Verify against the full message.</p>}
        {proposal.unchanged.map(c => <p key={c.id}>Unchanged · {c.area} · {c.previousValue}</p>)}
        {proposal.changes.map(c => <section key={c.id} className={card}>
          <h4 className="font-semibold">{c.baselineId?.startsWith("page:") ? "Website page" : c.area} · {c.kind}</h4>
          {c.baselineId?.startsWith("page:") && c.kind === "removed" && <p>Only this page will be removed. The website stays in scope.</p>}
          <p>Before · {c.previousValue ?? "No previous value"}</p>
          <p>Proposed · {c.proposedValue ?? (c.kind === "removed" ? "Remove" : "Clarify with client")}</p>
          {c.evidence.map(e => <blockquote key={e} className="border-l-2 border-border pl-3 text-secondary">“{e}”</blockquote>)}
          {c.isPotentialScopeCreep && <p className="text-unclear-text">Potential scope expansion</p>}
          {c.reversedExclusion && <p>Approval also lifts this exclusion · {c.reversedExclusion.value}</p>}
          <div className="flex flex-wrap gap-2">
            {(["accept", "reject", "clarify"] as const).map(action => {
              const selected = proposal.decisions[c.id] === action;
              return <button type="button" key={action} aria-pressed={selected}
                disabled={action === "accept" && blocked(c, proposal.message)}
                className={selected ? "btn-secondary !border-brand !bg-brand-tint !text-brand" : "btn-secondary"}
                onClick={() => persist(review(project, { decisions: { ...proposal.decisions, [c.id]: action } }))}>
                {{ accept: "Accept for proposal", reject: "Reject", clarify: "Needs clarification" }[action]}
              </button>;
            })}
          </div>
        </section>)}
        <p>Rejected changes are listed separately. Resolve all clarifications before requesting approval. Your review does not record client approval.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label htmlFor={feeId}>{chosen.some(c => c.area === "budget" && c.proposedValue) ? "Fee included in revised total (optional)" : "Additional fee with currency (optional)"}
            <input id={feeId} className={field} value={proposal.fee} onChange={e => persist(review(project, { fee: e.target.value }))} /></label>
          <label htmlFor={timelineId}>Deadline impact (optional)
            <input id={timelineId} className={field} value={proposal.timelineImpact} onChange={e => persist(review(project, { timelineImpact: e.target.value }))} /></label>
        </div>
        {ready ? <>
          <pre className="whitespace-pre-wrap rounded-control bg-page p-3 font-sans">{requestText(proposal)}</pre>
          <button type="button" className="btn-secondary" onClick={async () => {
            const current = session.snapshot();
            if (current.activeId !== proposal.proposalId) return;
            try {
              await navigator.clipboard.writeText(requestText(proposal));
              if (session.snapshot() === current) setNotice("Client request copied.");
            } catch {
              if (session.snapshot() === current) setNotice("Clipboard unavailable. Select the request above and copy manually.");
            }
          }}>Copy client request</button>
          <form className={card} key={requestText(proposal)} onSubmit={e => {
            e.preventDefault();
            void apply(new FormData(e.currentTarget));
          }}>
            <h4 className="font-semibold">Record client approval</h4>
            <label htmlFor={approvalSourceId} className="block">Source<input id={approvalSourceId} className={field} required name="source" placeholder="WhatsApp, email or call" /></label>
            <label htmlFor={approvalDateId} className="block">Approval date<input id={approvalDateId} type="date" className={field} required name="date" /></label>
            <label htmlFor={approvalEvidenceId} className="block">Client approval evidence<textarea id={approvalEvidenceId} className={field} required name="evidence" /></label>
            <label htmlFor={approvalConfirmedId} className="block"><input id={approvalConfirmedId} type="checkbox" name="confirmed" required /> The client explicitly approved the request above, including any exclusion reversals and commercial terms.</label>
            <button type="submit" className="btn-primary">Record approval and create version</button>
          </form>
        </> : !stale && <p>Accept or reject every change and accept at least one to prepare a request.</p>}
        </>}
      </div>}
    </fieldset>
    <p role="status" className="font-medium">{notice}</p>
    {project.proposals.map((a, index) => a.approval ? <details key={a.proposalId}>
      <summary className="cursor-pointer">v{a.approval.version} · Client approval · {a.approval.date}</summary>
      <p className="whitespace-pre-wrap">{a.approval.request}</p>
      <p>{a.approval.source} · {a.approval.evidence}</p>
    </details> : (index > 0 || !open) && <div key={a.proposalId}>
      <p className="whitespace-pre-wrap">Saved proposal · v{a.version} · {a.message}</p>
      <button type="button" disabled={disabled || busy} className="btn-secondary max-w-full"
        onClick={async () => {
          if (await run(() => resumeProposal(project, a.proposalId), "Previous proposal resumed.")) setMessage(a.message);
        }}>Resume previous proposal</button>
    </div>)}
    <ScopeVersionPanel key={project.scopeVersions.length} versions={history(project)} approvals={recordedScopeApprovals(project)} />
    {project.confirmedBaseline && project.scopeVersions[0]?.label !== "Freelancer baseline" &&
      <details><summary className="cursor-pointer">Original audit input · read only</summary>
        <p className="whitespace-pre-wrap">{project.originalAnalysis.originalText}</p>
      </details>}
  </div>;
}
