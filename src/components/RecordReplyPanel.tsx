"use client";

import { useId, useMemo, useState } from "react";
import type { SavedBriefEntry } from "@/lib/workspaceStore";
import {
  parseClientReply,
  REPLY_SOURCES,
  type ConfirmedClientReply,
  type ParserQuestion,
  type ReplySource,
} from "@/lib/replyParser";

interface RecordReplyPanelProps {
  snapshots: SavedBriefEntry["sentQuestions"];
  questions: ParserQuestion[];
  onApply: (
    confirmed: ConfirmedClientReply[],
    attachedNotes: Array<{ text: string; quote: string; source: ReplySource; date: string }>
  ) => { recorded: number; conflicts: number; saved: boolean };
}

type RowDecision = "accept" | "skip";

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function RecordReplyPanel({ questions: currentQuestions, snapshots, onApply }: RecordReplyPanelProps) {
  const fieldIdPrefix = useId().replace(/:/g, "");
  const sourceId = `${fieldIdPrefix}-reply-source`;
  const dateId = `${fieldIdPrefix}-reply-date`;
  const replyTextId = `${fieldIdPrefix}-reply-text`;
  const questionSetId = `${fieldIdPrefix}-question-set`;
  const [verifiedRef, setVerifiedRef] = useState("");
  const [rawText, setRawText] = useState("");
  const [source, setSource] = useState<ReplySource | "">("");
  const [date, setDate] = useState<string>(getTodayIso);
  const [decisions, setDecisions] = useState<Record<number, RowDecision>>({});
  const [overrides, setOverrides] = useState<Record<number, number>>({});
  const [selectedNoteIndices, setSelectedNoteIndices] = useState<number[]>([]);
  const [appliedCount, setAppliedCount] = useState<number | null>(null);
  const [feedback, setFeedback] = useState("");
  const tooLarge = rawText.length > 20_000 || rawText.split("\n", 501).length > 500;
  const ref = tooLarge ? undefined : rawText.match(/\(ref:\s*([0-9a-f]{4})\)/i)?.[1].toUpperCase();
  const candidates = snapshots.filter((snapshot) => snapshot.ref === ref);
  const automatic = candidates.length === 1 ? candidates[0] : undefined;
  const chosen = verifiedRef ? snapshots[Number(verifiedRef) - 1] : automatic;
  const questions = chosen?.questions ?? currentQuestions;
  const verified = Boolean(chosen);

  const parsed = useMemo(() => {
    if (tooLarge || !rawText.trim()) return null;
    return parseClientReply(rawText, questions);
  }, [rawText, questions, tooLarge]);

  const isAfterCall = source === "Entered by me after a call";

  const canApply = useMemo(() => {
    if (!source || !parsed || !verified) return false;
    const hasAccepted = parsed.matches.some((m) => {
      const decision =
        decisions[m.n] ??
        (parsed.refMismatch || m.status === "conflict" ? "skip" : "accept");
      if (decision !== "accept") return false;
      if (m.status === "unsure") return false;
      const chosenIdx = overrides[m.n] ?? m.selectedOptionIndex;
      return chosenIdx !== null;
    });
    return hasAccepted || selectedNoteIndices.length > 0;
  }, [source, parsed, decisions, overrides, selectedNoteIndices, verified]);

  function handleApply() {
    if (!source || !parsed || !verified) return;

    const confirmed: ConfirmedClientReply[] = [];
    for (const m of parsed.matches) {
      const decision =
        decisions[m.n] ??
        (parsed.refMismatch || m.status === "conflict" ? "skip" : "accept");
      if (decision !== "accept") continue;

      const q = questions.find((item) => item.n === m.n);
      if (!q) continue;

      const chosenIdx = overrides[m.n] ?? m.selectedOptionIndex;
      if (chosenIdx === null || chosenIdx < 0 || chosenIdx >= q.options.length) {
        continue;
      }

      const answerText = q.options[chosenIdx];
      if (answerText.trim().toLowerCase() === "not sure") continue;

      confirmed.push({
        n: m.n,
        questionId: q.id,
        question: m.question,
        answer: answerText,
        source,
        date,
        ...(isAfterCall ? {} : { replyQuote: m.quote }),
        linkedItemId: q.linkedItemId,
      });
    }

    const attachedNotes = selectedNoteIndices
      .map((idx) => parsed.unmatched[idx])
      .filter(Boolean)
      .map((seg) => ({
        text: seg.text,
        quote: isAfterCall ? "entered by freelancer" : seg.quote,
        source,
        date,
      }));

    const outcome = onApply(confirmed, attachedNotes);
    if (outcome.saved) setSelectedNoteIndices([]);
    setAppliedCount(outcome.saved ? outcome.recorded : null);
    setFeedback(outcome.saved
      ? `${outcome.conflicts} conflicting answer(s) require review. Existing decisions were preserved.`
      : "Save failed. Decisions remain in memory. Use Retry save in the workbench.");
  }

  return (
    <section className="rounded-card border border-border bg-surface p-4 space-y-4 text-body">
      <div>
        <h3 className="text-base font-semibold text-ink">Record client reply</h3>
        <p className="text-xs text-secondary">
          Paste the client&apos;s reply below. Nothing is saved until you review and click Apply.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={sourceId} className="mb-1 block text-xs font-medium text-secondary">
            Source (required)
          </label>
          <select
            id={sourceId}
            value={source}
            onChange={(e) => setSource(e.target.value as ReplySource)}
            className="w-full rounded-lg border border-border-strong bg-page px-3 py-2 text-sm text-body"
            required
          >
            <option value="">Select source…</option>
            {REPLY_SOURCES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={dateId} className="mb-1 block text-xs font-medium text-secondary">Date</label>
          <input
            id={dateId}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-lg border border-border-strong bg-page px-3 py-2 text-sm text-body"
          />
        </div>
      </div>

      <div>
        <label htmlFor={replyTextId} className="mb-1 block text-xs font-medium text-secondary">
          Client reply text
        </label>
        <textarea
          id={replyTextId}
          rows={4}
          value={rawText}
          onChange={(e) => {
            setRawText(e.target.value);
            setVerifiedRef("");
            setDecisions({});
            setOverrides({});
            setSelectedNoteIndices([]);
            setFeedback("");
            setAppliedCount(null);
          }}
          placeholder="Paste WhatsApp/email reply (e.g. Code: 1a 2b or 1) Deadline: b) within 1 month)"
          className="w-full rounded-lg border border-border-strong bg-page px-3 py-2 text-sm text-body placeholder:text-muted"
        />
        {tooLarge && <p role="alert">Split the reply into parts of up to 20,000 characters and 500 lines before reviewing it.</p>}
      </div>

      {!automatic && (
        <label className="block text-xs">
          Verify the exact sent question set before applying this reply
          <select className="mt-2 block w-full rounded-control border px-3" id={questionSetId} value={verifiedRef} onChange={(e) => {
            setVerifiedRef(e.target.value);
            setDecisions({});
            setOverrides({});
          }}>
            <option value="">Choose sent questions</option>
            {snapshots.map((snapshot, index) => (
              <option key={index} value={String(index + 1)}>
                {snapshot.ref} — {snapshot.questions.map((q) => q.question).join(" / ")}
              </option>
            ))}
          </select>
        </label>
      )}
      {feedback && <p role="status" className="text-xs">{feedback}</p>}

      {parsed?.refMismatch && (
        <div className="rounded-lg border border-unclear-border bg-unclear-bg p-3 text-sm text-unclear-text">
          {parsed.refWarning}
        </div>
      )}

      {parsed && parsed.matches.length > 0 && (
        <div className="overflow-x-auto">
          <table className="reply-table w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b">
                <th className="py-2 pr-3">Question</th>
                <th className="py-2 pr-3">How I read it</th>
                <th className="py-2 pr-3">Exact quote</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {parsed.matches.map((row) => {
                const q = questions.find((item) => item.n === row.n);
                const decision =
                  decisions[row.n] ??
                  (parsed.refMismatch || row.status === "conflict"
                    ? "skip"
                    : "accept");
                const selectedIdx = overrides[row.n] ?? row.selectedOptionIndex;
                const answerId = `${fieldIdPrefix}-answer-${row.n}`;

                return (
                  <tr key={row.n} className="border-b align-top">
                    <td className="py-2 pr-3 font-medium">
                      {row.n}. {row.question}
                    </td>
                    <td className="py-2 pr-3">
                      {row.status === "unsure" && (
                        <span className="font-medium text-unclear-text">
                          Client unsure (stays open)
                        </span>
                      )}
                      {row.status === "conflict" && (
                        <span className="font-medium text-missing-text">
                          Conflict — pick one:
                        </span>
                      )}
                      {q && row.status !== "unsure" && (
                        <>
                        <label htmlFor={answerId} className="sr-only">
                          Selected answer for question {row.n}: {row.question}
                        </label>
                        <select
                          id={answerId}
                          value={selectedIdx ?? ""}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setOverrides((prev) => ({ ...prev, [row.n]: val }));
                            setDecisions((prev) => ({
                              ...prev,
                              [row.n]: "accept",
                            }));
                          }}
                          className="mt-1 block w-full rounded border border-border-strong bg-page px-2 py-1 text-xs text-body"
                        >
                          <option value="">Select option…</option>
                          {q.options.map((opt, idx) => (
                            <option key={idx} value={idx}>
                              {String.fromCharCode(97 + idx)}) {opt}
                            </option>
                          ))}
                        </select>
                        </>
                      )}
                    </td>
                    <td className="py-2 pr-3 font-mono">
                      {isAfterCall ? "entered by freelancer" : `"${row.quote}"`}
                    </td>
                    <td className="py-2">
                      {row.status === "unsure" ? (
                        <span className="text-secondary">Stays open</span>
                      ) : (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setDecisions((prev) => ({
                                ...prev,
                                [row.n]: "accept",
                              }))
                            }
                            aria-pressed={decision === "accept"}
                            className={`rounded px-2 py-1 ${
                              decision === "accept"
                                ? "bg-confirmed-bg text-confirmed-text font-semibold"
                                : "border border-border-strong bg-surface text-ink hover:bg-surface-subtle"
                            }`}
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setDecisions((prev) => ({
                                ...prev,
                                [row.n]: "skip",
                              }))
                            }
                            aria-pressed={decision === "skip"}
                            className={`rounded px-2 py-1 ${
                              decision === "skip"
                                ? "bg-context-bg text-context-text font-semibold"
                                : "border border-border-strong bg-surface text-ink hover:bg-surface-subtle"
                            }`}
                          >
                            Skip
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {parsed && parsed.unmatched.length > 0 && (
        <div className="space-y-2 rounded-lg border border-border bg-surface-subtle p-3 text-body">
          <p className="text-xs font-semibold text-ink">
            Unmatched text (never auto-applied — optionally attach as a note)
          </p>
          {parsed.unmatched.map((seg, idx) => {
            const checked = selectedNoteIndices.includes(idx);
            return (
              <label
                key={idx}
                className="flex cursor-pointer items-start gap-2 text-xs text-body"
              >
                <input
                  id={`${fieldIdPrefix}-reply-note-${idx}`}
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setSelectedNoteIndices((prev) =>
                      checked ? prev.filter((i) => i !== idx) : [...prev, idx]
                    )
                  }
                />
                <span>
                  Attach as note:{" "}
                  <span className="font-mono">&quot;{seg.quote}&quot;</span>
                </span>
              </label>
            );
          })}
        </div>
      )}

      <div className="flex items-center gap-3">
        <button
          type="button"
          disabled={!canApply}
          onClick={handleApply}
          className="btn-primary rounded-pill px-4 py-2 text-sm font-medium"
        >
          Apply
        </button>
        {appliedCount !== null && (
          <span className="text-xs text-confirmed-text">
            Applied {appliedCount} confirmed answer(s).
          </span>
        )}
      </div>
    </section>
  );
}
