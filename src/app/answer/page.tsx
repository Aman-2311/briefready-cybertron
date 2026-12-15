"use client";

import { useEffect, useMemo, useState } from "react";
import {
  buildWhatsAppReplyUrl,
  decodeAnswerHash,
  formatClientReplyText,
  MAX_STRING_LEN,
  type AnswerLinkPayload,
} from "@/lib/answerLink";

export default function ClientAnswerPage() {
  const [status, setStatus] = useState<"loading" | "invalid" | "ready">(
    "loading"
  );
  const [payload, setPayload] = useState<AnswerLinkPayload | null>(null);
  const [selectedByNumber, setSelectedByNumber] = useState<
    Record<number, number>
  >({});
  const [notesByNumber, setNotesByNumber] = useState<Record<number, string>>(
    {}
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const parseCurrentHash = () => {
      const result = decodeAnswerHash(window.location.hash);
      if (!result.ok) {
        setPayload(null);
        setStatus("invalid");
        return;
      }
      setPayload(result.payload);
      setStatus("ready");
    };

    parseCurrentHash();
    window.addEventListener("hashchange", parseCurrentHash);
    return () => window.removeEventListener("hashchange", parseCurrentHash);
  }, []);

  const answeredCount = useMemo(() => {
    if (!payload) return 0;
    return payload.questions.filter(
      (q) => selectedByNumber[q.n] !== undefined
    ).length;
  }, [payload, selectedByNumber]);

  const replyText = useMemo(() => {
    if (!payload) return "";
    return formatClientReplyText({
      payload,
      selectedByNumber,
      notesByNumber,
    });
  }, [payload, selectedByNumber, notesByNumber]);

  const whatsappUrl = useMemo(() => {
    if (!payload) return "https://wa.me/";
    return buildWhatsAppReplyUrl(replyText, payload.wa);
  }, [payload, replyText]);

  async function handleCopyAnswers() {
    if (!replyText) return;
    setCopied(false);
    try { await navigator.clipboard.writeText(replyText); }
    catch { window.alert("Clipboard unavailable. Copy your reply manually."); return; }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  if (status === "loading") {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl items-center justify-center px-4 py-10">
        <p className="text-sm text-neutral-600">Loading questions…</p>
      </main>
    );
  }

  if (status === "invalid" || !payload) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl items-center justify-center px-4 py-10">
        <div className="w-full rounded-2xl border border-neutral-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-semibold text-neutral-900">
            This link is not valid
          </h1>
          <p className="mt-2 text-sm text-neutral-600">
            Please ask the sender for a fresh question link.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-xl [overflow-wrap:anywhere] px-4 py-6 pb-20">
      <header className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-neutral-600">
          {payload.from ? `Questions from ${payload.from}` : "Project Questions"}
        </p>
        <h1 className="mt-1 text-xl font-bold text-neutral-900">
          Tap your choices below
        </h1>
        <p className="mt-2 text-sm font-medium text-neutral-700">
          {answeredCount} of {payload.questions.length} answered
        </p>
      </header>

      <div className="space-y-4">
        {payload.questions.map((item) => {
          const selectedIdx = selectedByNumber[item.n];
          return (
            <section
              key={item.n}
              className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm"
            >
              <fieldset className="min-w-0">
                <legend className="text-base font-semibold text-neutral-900">
                  {item.n}. {item.q}
                </legend>

                <div className="mt-3 space-y-2">
                  {item.options.map((option, optIdx) => {
                    const letter = String.fromCharCode(97 + optIdx);
                    const isChecked = selectedIdx === optIdx;
                    const inputId = `q-${item.n}-opt-${optIdx}`;

                    return (
                      <label
                        key={inputId}
                        htmlFor={inputId}
                        className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition ${
                          isChecked
                            ? "border-neutral-900 ring-1 ring-neutral-900 bg-neutral-100 font-medium text-neutral-950"
                            : "border-neutral-400 bg-white text-neutral-800 hover:bg-neutral-50"
                        }`}
                      >
                        <input
                          id={inputId}
                          type="radio"
                          name={`question-${item.n}`}
                          checked={isChecked}
                          onChange={() =>
                            setSelectedByNumber((prev) => ({
                              ...prev,
                              [item.n]: optIdx,
                            }))
                          }
                          className="h-4 w-4 shrink-0 accent-neutral-900"
                        />
                        <span className="break-words">
                          {letter}) {option}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div className="mt-3">
                <label
                  htmlFor={`note-${item.n}`}
                  className="block text-xs font-medium text-neutral-600"
                >
                  Optional note
                </label>
                <input
                  id={`note-${item.n}`}
                  type="text"
                  maxLength={MAX_STRING_LEN}
                  value={notesByNumber[item.n] ?? ""}
                  onChange={(e) =>
                    setNotesByNumber((prev) => ({
                      ...prev,
                      [item.n]: e.target.value,
                    }))
                  }
                  placeholder="Add any extra detail (optional)"
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-neutral-500 bg-white px-3 py-2 text-base text-neutral-900 placeholder:text-neutral-600 focus:border-neutral-900"
                />
              </div>
            </section>
          );
        })}
      </div>

      <section className="mt-6 rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
        <h2 className="text-sm font-semibold text-neutral-900">
          Preview of your reply
        </h2>
        <pre className="mt-2 whitespace-pre-wrap break-words rounded-xl border border-neutral-200 bg-white p-3 font-mono text-xs text-neutral-800">
          {replyText}
        </pre>

        <p className="mt-3 text-sm text-neutral-700">
          Opening WhatsApp shares this reply in a URL. Verify the recipient
          {payload.wa ? " (+" + payload.wa + ")" : ""} before sending.
        </p>
        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            Send answers on WhatsApp
          </a>
          <button
            type="button"
            onClick={handleCopyAnswers}
            className="min-h-[44px] rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-900 hover:bg-neutral-100"
          >
            {copied ? "Copied!" : "Copy answers"}
          </button>
        </div>
      </section>
    </main>
  );
}
