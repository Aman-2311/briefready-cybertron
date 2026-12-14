"use client";

import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { BrandLogo } from "./BrandLogo";

interface WorkspaceBootSplashProps {
  onComplete: () => void;
}

const BOOT_STEPS = [
  "Workspace & templates",
  "Evidence verifier",
  "Brief & PDF export",
] as const;

/**
 * Initial SaaS workspace boot screen with slim nav skeleton and 3 live step rows.
 */
export function WorkspaceBootSplash({ onComplete }: WorkspaceBootSplashProps) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const t1 = setTimeout(() => setStep(1), 380);
    const t2 = setTimeout(() => setStep(2), 780);
    const t3 = setTimeout(() => setStep(3), 1150);
    const tDone = setTimeout(() => onComplete(), 1450);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(tDone);
    };
  }, [onComplete]);

  const progressPct = step === 0 ? 28 : step === 1 ? 64 : step === 2 ? 88 : 100;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Preparing BriefReady workspace"
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-surface-subtle text-body"
    >
      {/* Slim Top Bar with Skeleton Placeholders */}
      <div className="flex h-14 items-center justify-between border-b border-border bg-surface px-6">
        <div className="flex items-center gap-6">
          <BrandLogo size="sm" variant="monogram" />
          <nav
            aria-hidden="true"
            className="hidden items-center gap-5 text-[13px] font-medium text-secondary sm:flex"
          >
            <span className="text-ink">Workbench</span>
            <span>Projects</span>
            <span>Import &amp; Export</span>
            <span>Settings</span>
          </nav>
        </div>

        <div aria-hidden="true" className="hidden items-center gap-2 sm:flex">
          <div className="h-7 w-20 animate-pulse rounded-control border border-border bg-surface-subtle" />
          <div className="h-7 w-24 animate-pulse rounded-control border border-border bg-surface-subtle" />
        </div>
      </div>

      {/* Centered Workspace Preparation Card */}
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="animate-panel w-full max-w-[440px] rounded-card border border-border bg-surface p-7 shadow-[var(--shadow-popover)]">
          <div className="flex flex-col items-center text-center">
            <BrandLogo size="lg" showWordmark={false} variant="document" />
            <h1 className="type-h2 mt-4">Preparing BriefReady workspace</h1>
            <p className="type-small mt-1 text-secondary">
              Setting up your requirement auditing environment...
            </p>
          </div>

          {/* Linear Progress Track */}
          <div className="mt-5 h-2 w-full overflow-hidden rounded-pill bg-surface-subtle">
            <div
              className="h-full rounded-pill bg-brand transition-all duration-300 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Interactive Step Status Rows */}
          <ul className="mt-5 divide-y divide-border rounded-control border border-border bg-page">
            {BOOT_STEPS.map((label, idx) => {
              const isDone = step > idx;
              const isActive = step === idx;
              return (
                <li
                  key={label}
                  className="flex items-center justify-between px-3.5 py-2.5 text-[13px]"
                >
                  <span className="inline-flex items-center gap-2.5 font-medium text-ink">
                    {isDone ? (
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-pill bg-confirmed-bg text-confirmed-text">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    ) : isActive ? (
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-pill bg-brand-tint">
                        <span className="h-2.5 w-2.5 animate-pulse rounded-pill bg-brand" />
                      </span>
                    ) : (
                      <span className="inline-flex h-5 w-5 items-center justify-center">
                        <span className="h-2 w-2 rounded-pill bg-border-strong" />
                      </span>
                    )}
                    {label}
                  </span>

                  <span
                    className={
                      isDone
                        ? "font-medium text-confirmed-text"
                        : isActive
                          ? "font-medium text-brand"
                          : "text-muted"
                    }
                  >
                    {isDone
                      ? "Completed"
                      : isActive
                        ? "Initializing..."
                        : "Pending"}
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 flex items-center justify-between">
            <p className="text-[12px] text-muted">
              0-API local prescan active • Stateless &amp; secure
            </p>
            <button
              type="button"
              onClick={onComplete}
              className="text-[12px] font-semibold text-brand hover:underline"
            >
              Skip
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface AuditProgressCardProps {
  stage: number;
}

const AUDIT_STAGES = [
  "Parsing request",
  "Verifying quotes",
  "Building brief",
] as const;

/**
 * Clean 3-stage live audit loader shown while /api/analyze is running.
 */
export function AuditProgressCard({ stage }: AuditProgressCardProps) {
  const clamped = Math.max(0, Math.min(2, stage));
  const pct = clamped === 0 ? 34 : clamped === 1 ? 68 : 92;

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-panel mx-auto w-full max-w-[540px] rounded-card border border-border bg-surface p-7 shadow-[var(--shadow-popover)]"
    >
      <div className="flex flex-col items-center text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-card border border-border bg-brand-tint">
          <BrandLogo size="md" showWordmark={false} variant="document" />
        </div>
        <h2 className="type-h1 mt-4">BriefReady</h2>
        <p className="type-small mt-1 inline-flex items-center gap-2 text-secondary">
          <Loader2
            className="h-3.5 w-3.5 animate-spin text-brand"
            aria-hidden="true"
          />
          Reviewing request &amp; verifying evidence...
        </p>
      </div>

      {/* Progress Bar + Percentage */}
      <div className="mt-6">
        <div className="h-2.5 w-full overflow-hidden rounded-pill bg-surface-subtle">
          <div
            className="h-full rounded-pill bg-brand transition-all duration-300 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="mt-1.5 text-right text-[12px] font-semibold text-muted">
          {pct}%
        </div>
      </div>

      {/* Three Interactive Stage Pills */}
      <ol className="mt-4 grid gap-2.5 sm:grid-cols-3">
        {AUDIT_STAGES.map((label, idx) => {
          const isDone = clamped > idx;
          const isCurrent = clamped === idx;

          const pillClass = isDone
            ? "border-confirmed-border bg-confirmed-bg text-confirmed-text"
            : isCurrent
              ? "border-unclear-border bg-unclear-bg text-unclear-text"
              : "border-border bg-surface-subtle text-muted";

          return (
            <li
              key={label}
              className={`flex items-center justify-center gap-1.5 rounded-control border px-3 py-2 text-[13px] font-semibold ${pillClass}`}
            >
              {isDone ? (
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : isCurrent ? (
                <span className="h-2 w-2 shrink-0 animate-pulse rounded-pill bg-brand" />
              ) : (
                <span className="h-2 w-2 shrink-0 rounded-pill bg-border-strong" />
              )}
              <span>{label}</span>
            </li>
          );
        })}
      </ol>

      <p className="mt-5 text-center text-[12px] text-muted">
        0-API client-side checks active • Stateless &amp; Secure
      </p>
    </div>
  );
}
