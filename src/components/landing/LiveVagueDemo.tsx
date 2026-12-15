"use client";

import { useMemo, useState } from "react";
import styles from "./landing.module.css";

interface VagueRule {
  pattern: RegExp;
  label: string;
  question: string;
}

const VAGUE_RULES: VagueRule[] = [
  {
    pattern: /\b(modern|clean|simple|premium|nice|good looking|stylish)\b/gi,
    label: "Unclear visual style",
    question: "Can you share 1 or 2 reference websites whose layout you like?",
  },
  {
    pattern: /\b(fast|quickly|jaldi|urgent|asap|before the festival|soon)\b/gi,
    label: "Missing exact deadline",
    question: "What exact date do you need the first version live?",
  },
  {
    pattern: /\b(budget not problem|budget is not a problem|flexible|cheap|affordable|kam paise)\b/gi,
    label: "Undefined budget range",
    question: "Which budget range fits best so we can match the right scope?",
  },
  {
    pattern: /\b(all features|everything|sab kuch|full website|app also|etc)\b/gi,
    label: "Open-ended scope",
    question: "Which 3 core pages or actions must be ready for launch?",
  },
];

const SAMPLE_PROMPTS = [
  {
    label: "Bakery (English)",
    text: "I need a modern website for my bakery fast. Budget is not a problem; I need it before the festival.",
  },
  {
    label: "Fashion (Hinglish)",
    text: "Mujhe jaldi ek modern fashion site chahiye; sab kuch simple aur premium look hona chahiye.",
  },
  {
    label: "Clinic (Marathi mix)",
    text: "Mala urgent clinic website havi ahe, clean look aani booking form; budget is flexible.",
  },
];

export function LiveVagueDemo() {
  const [input, setInput] = useState(SAMPLE_PROMPTS[0].text);

  const analysis = useMemo(() => {
    const matchedRules: VagueRule[] = [];
    const spans: Array<{ start: number; end: number }> = [];

    VAGUE_RULES.forEach((rule) => {
      const regex = new RegExp(rule.pattern.source, "gi");
      let match: RegExpExecArray | null;
      let hit = false;
      while ((match = regex.exec(input)) !== null) {
        hit = true;
        spans.push({ start: match.index, end: match.index + match[0].length });
      }
      if (hit) matchedRules.push(rule);
    });

    spans.sort((a, b) => a.start - b.start);
    const merged: Array<{ start: number; end: number }> = [];
    spans.forEach((span) => {
      const last = merged[merged.length - 1];
      if (!last || span.start > last.end) {
        merged.push({ ...span });
      } else if (span.end > last.end) {
        last.end = span.end;
      }
    });

    const segments: Array<{ text: string; vague: boolean }> = [];
    let cursor = 0;
    merged.forEach((span) => {
      if (span.start > cursor) {
        segments.push({ text: input.slice(cursor, span.start), vague: false });
      }
      segments.push({ text: input.slice(span.start, span.end), vague: true });
      cursor = span.end;
    });
    if (cursor < input.length) {
      segments.push({ text: input.slice(cursor), vague: false });
    }

    return { segments, matchedRules };
  }, [input]);

  return (
    <div className={styles.lpWidgetBox}>
      <div className={styles.lpPresetRow}>
        {SAMPLE_PROMPTS.map((sample) => (
          <button
            key={sample.label}
            type="button"
            className={styles.lpPresetBtn}
            onClick={() => setInput(sample.text)}
          >
            {sample.label}
          </button>
        ))}
      </div>

      <textarea
        name="demo-request"
        autoComplete="off"
        aria-label="Type a vague client request"
        className={styles.lpTextarea}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Type a client message with vague terms like modern, fast, or a flexible budget..."
      />

      <div className={styles.lpDemoGrid}>
        <div className={styles.lpDemoPane}>
          <p className={styles.lpPaneLabel}>Detected vague words</p>
          <p style={{ margin: 0, lineHeight: 1.65 }}>
            {analysis.segments.length === 0
              ? "Type a short request above to inspect it."
              : analysis.segments.map((seg, i) =>
                  seg.vague ? (
                    <mark key={i} className={styles.lpVagueMark}>
                      {seg.text}
                    </mark>
                  ) : (
                    <span key={i}>{seg.text}</span>
                  )
                )}
          </p>
        </div>

        <div className={styles.lpDemoPane}>
          <p className={styles.lpPaneLabel}>Suggested clarifying question</p>
          {analysis.matchedRules.length > 0 ? (
            <div style={{ display: "grid", gap: "0.65rem" }}>
              <strong style={{ fontSize: "0.95rem" }}>
                {analysis.matchedRules[0].question}
              </strong>
              <span style={{ fontSize: "0.82rem", color: "var(--lp-muted)" }}>
                Flagged: {analysis.matchedRules.map((r) => r.label).join(" · ")}
              </span>
            </div>
          ) : (
            <p style={{ margin: 0, fontSize: "0.92rem", color: "var(--lp-muted)" }}>
              No vague phrases detected yet. Try adding words like &ldquo;fast&rdquo;,
              &ldquo;modern&rdquo;, or &ldquo;a flexible budget&rdquo;.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
