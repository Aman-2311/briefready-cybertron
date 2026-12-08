"use client";

import { useEffect } from "react";
import { ChevronLeft, ChevronRight, Compass, X } from "lucide-react";

export interface TourStep {
  target: "sidebar" | "pastebox" | "theme" | "workbench";
  title: string;
  body: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    target: "sidebar",
    title: "1. Multi-Page Studio Workspace",
    body: "Switch between your Audit Workbench, Saved Briefs history, Client Contacts, Scope-Change Diff, Integrations, and Settings—all stored locally in your browser.",
  },
  {
    target: "pastebox",
    title: "2. Live Guide, Voice & WhatsApp Import",
    body: "Paste English, Hinglish, Hindi, or Marathi messages, dictate via microphone, or upload WhatsApp .txt chats. Local rules underline vague words and flag dates/budgets before any AI call.",
  },
  {
    target: "theme",
    title: "3. Three Themes & Focus Mode",
    body: "Switch between Warm Editorial, Minimalist Light, and Midnight Focus (Dark), or toggle Focus Mode to hide the sidebar while auditing long client threads.",
  },
  {
    target: "workbench",
    title: "4. Verbatim Evidence & Live PDF Export",
    body: "Every Confirmed or Unclear card links to an exact verbatim quote. Click any item for keyboard details (↑/↓, Esc), refine questions, and export a live-edited PDF.",
  },
];

interface SpotlightTourProps {
  stepIndex: number | null;
  onStepChange: (next: number | null) => void;
}

export function SpotlightTour({ stepIndex, onStepChange }: SpotlightTourProps) {
  useEffect(() => {
    if (stepIndex === null) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onStepChange(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stepIndex, onStepChange]);

  if (stepIndex === null || !TOUR_STEPS[stepIndex]) return null;

  const step = TOUR_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="tour-step-title"
      className="animate-panel fixed right-4 bottom-4 z-50 w-[calc(100%-2rem)] max-w-[380px] rounded-card border-2 border-brand bg-surface p-5 shadow-[var(--shadow-popover)] sm:right-6 sm:bottom-6"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-brand">
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          Workspace Guide ({stepIndex + 1}/{TOUR_STEPS.length})
        </span>
        <button
          type="button"
          onClick={() => onStepChange(null)}
          aria-label="Close workspace guide"
          className="btn-icon -mt-1 -mr-1 !min-h-[32px] !min-w-[32px]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <h3 id="tour-step-title" className="type-h3 mt-2">
        {step.title}
      </h3>
      <p className="type-small mt-1.5 text-secondary">{step.body}</p>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3">
        <button
          type="button"
          onClick={() => onStepChange(null)}
          className="text-[12px] font-semibold text-muted hover:text-ink"
        >
          Skip tour
        </button>

        <div className="flex items-center gap-2">
          {!isFirst && (
            <button
              type="button"
              onClick={() => onStepChange(stepIndex - 1)}
              className="btn-secondary !min-h-[34px] !px-2.5 !text-[13px]"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back
            </button>
          )}
          <button
            type="button"
            onClick={() => onStepChange(isLast ? null : stepIndex + 1)}
            className="btn-primary !min-h-[34px] !px-3.5 !text-[13px]"
          >
            {isLast ? "Finish" : "Next"}
            {!isLast && (
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}