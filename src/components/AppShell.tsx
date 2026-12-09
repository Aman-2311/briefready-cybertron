"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Activity,
  Bookmark,
  Compass,
  Layers,
  Maximize2,
  Menu,
  Minimize2,
  Moon,
  Plug,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { FooterModals, type FooterModalType } from "./FooterModals";
import { ThemeBackdrop } from "./ThemeBackdrop";
import type { ThemeMode, WorkspaceSettings } from "@/lib/workspaceStore";

export type AppPageId =
  | "workbench"
  | "saved"
  | "contacts"
  | "team"
  | "integrations"
  | "settings";

interface AppShellProps {
  activePage: AppPageId;
  onNavigate: (page: AppPageId) => void;
  savedCount: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  theme: ThemeMode;
  onThemeChange: (next: ThemeMode) => void;
  focusMode: boolean;
  onToggleFocusMode: () => void;
  settings: WorkspaceSettings;
  onNewRequest: () => void;
  primaryActionLabel?: string;
  onStartTour: () => void;
  tourTarget?: string | null;
  children: ReactNode;
}

const THEME_OPTIONS: Array<{
  id: ThemeMode;
  label: string;
  short: string;
}> = [
  { id: "editorial", label: "Warm Editorial", short: "Editorial" },
  { id: "minimal", label: "Minimalist Light", short: "Minimal" },
  { id: "dark", label: "Midnight Focus (Dark)", short: "Dark" },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "BR";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AppShell({
  activePage,
  onNavigate,
  savedCount,
  searchQuery,
  onSearchChange,
  theme,
  onThemeChange,
  focusMode,
  onToggleFocusMode,
  settings,
  onNewRequest,
  primaryActionLabel = "Analyse Request",
  onStartTour,
  tourTarget,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [footerModal, setFooterModal] = useState<FooterModalType>(null);

  const navItems: Array<{
    id: AppPageId;
    label: string;
    icon: typeof Activity;
    badge?: number;
  }> = [
    { id: "workbench", label: "Audit Workbench", icon: Activity },
    { id: "saved", label: "Saved Briefs", icon: Bookmark, badge: savedCount },
    { id: "contacts", label: "Client Contacts", icon: Users },
    { id: "team", label: "Team Workspace", icon: Layers },
    { id: "integrations", label: "Integrations", icon: Plug },
  ];

  function handleNavClick(page: AppPageId) {
    onNavigate(page);
    setMobileMenuOpen(false);
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (searchQuery.trim() && activePage !== "saved") {
      onNavigate("saved");
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* Logo Header */}
        <div className="flex h-14 items-center justify-between border-b border-border px-4">
          <button
            type="button"
            onClick={() => handleNavClick("workbench")}
            className="text-left focus-visible:rounded-control"
          >
            <BrandLogo size="sm" variant="document" />
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="btn-icon lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Workspace navigation" className="p-3">
          <p className="type-label mb-2 px-2.5 text-muted">Navigation</p>
          <ul className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex min-h-[40px] w-full items-center justify-between rounded-control px-3 text-[14px] font-medium transition-colors ${
                      isActive
                        ? "bg-brand-tint font-semibold text-brand"
                        : "text-secondary hover:bg-surface-subtle hover:text-ink"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.badge === "number" && item.badge > 0 && (
                      <span
                        className={`rounded-pill px-2 py-0.5 text-[11px] font-semibold ${
                          isActive
                            ? "bg-brand text-brand-contrast"
                            : "bg-surface-subtle text-secondary"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      {/* Bottom Settings & Account Card */}
      <div className="border-t border-border p-3 space-y-1">
        <button
          type="button"
          onClick={() => handleNavClick("settings")}
          aria-current={activePage === "settings" ? "page" : undefined}
          className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-control px-3 text-[14px] font-medium transition-colors ${
            activePage === "settings"
              ? "bg-brand-tint font-semibold text-brand"
              : "text-secondary hover:bg-surface-subtle hover:text-ink"
          }`}
        >
          <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Settings</span>
        </button>

        <button
          type="button"
          onClick={() => handleNavClick("settings")}
          className="flex w-full items-center gap-2.5 rounded-control border border-border bg-page p-2.5 text-left transition-colors hover:bg-surface-subtle"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-pill bg-brand text-[12px] font-bold text-brand-contrast">
            {getInitials(settings.displayName)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold text-ink">
              {settings.displayName}
            </p>
            <p className="truncate text-[11px] text-muted">
              {settings.tierLabel}
            </p>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-page text-body">
      <ThemeBackdrop theme={theme} />

      {/* Desktop Persistent Sidebar (hidden in Focus Mode) */}
      {!focusMode && (
        <aside
          className={`hidden w-[236px] shrink-0 border-r border-border bg-surface lg:block ${
            tourTarget === "sidebar" ? "tour-spotlight" : ""
          }`}
        >
          <div className="sticky top-0 h-screen">{sidebarContent}</div>
        </aside>
      )}

      {/* Mobile Slide-Over Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/45 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="h-full w-[260px] border-r border-border bg-surface shadow-[var(--shadow-popover)]"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column: Top Bar + Page Body + Footer */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-surface px-4 sm:px-6">
          {/* Left: Mobile Menu + Search Bar */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            {!focusMode && (
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="btn-icon lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
            )}

            {focusMode && (
              <button
                type="button"
                onClick={() => onNavigate("workbench")}
                className="mr-1 shrink-0"
              >
                <BrandLogo size="sm" variant="monogram" />
              </button>
            )}

            <form
              onSubmit={handleSearchSubmit}
              className="relative hidden max-w-[340px] flex-1 sm:block"
            >
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search past requests"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  if (e.target.value.trim() && activePage !== "saved") {
                    onNavigate("saved");
                  }
                }}
                placeholder="Search past requests..."
                className="h-9 w-full rounded-control border border-border bg-page pl-9 pr-3 text-[13px] text-body placeholder:text-muted focus:border-brand"
              />
            </form>
          </div>

          {/* Right: Theme Switch + Guide + Focus Toggle + Analyse CTA */}
          <div className="flex items-center gap-2">
            {/* 3-Theme Switcher */}
            <div
              role="group"
              aria-label="Color theme"
              className={`hidden items-center rounded-control border border-border bg-page p-0.5 md:inline-flex ${
                tourTarget === "theme" ? "tour-spotlight" : ""
              }`}
            >
              {THEME_OPTIONS.map((opt) => {
                const active = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onThemeChange(opt.id)}
                    aria-pressed={active}
                    title={opt.label}
                    className={`inline-flex h-7 items-center gap-1 rounded-[6px] px-2.5 text-[12px] font-semibold transition-colors ${
                      active
                        ? "bg-surface text-brand shadow-xs"
                        : "text-secondary hover:text-ink"
                    }`}
                  >
                    {opt.id === "dark" ? (
                      <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : opt.id === "editorial" ? (
                      <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{opt.short}</span>
                  </button>
                );
              })}
            </div>

            {/* Interactive Spotlight Guide Button */}
            {!focusMode && (
              <button
                type="button"
                onClick={onStartTour}
                className="btn-ghost hidden sm:inline-flex"
                title="Interactive walkthrough of BriefReady features"
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                Guide
              </button>
            )}

            <Link
              href="/"
              className="text-sm font-medium underline-offset-4 hover:underline"
            >
              Product tour
            </Link>

            {/* Focus Mode Toggle */}
            <button
              type="button"
              onClick={onToggleFocusMode}
              aria-pressed={focusMode}
              title={
                focusMode
                  ? "Exit Focus Mode"
                  : "Focus Mode (hide sidebar & footer)"
              }
              className="btn-icon border border-border bg-page"
            >
              {focusMode ? (
                <Minimize2 className="h-4 w-4 text-brand" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {/* Primary Header CTA */}
            <button
              type="button"
              onClick={onNewRequest}
              className="btn-primary !min-h-[36px] !px-3.5 !text-[13px]"
            >
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{primaryActionLabel}</span>
              <span className="sm:hidden">Edit</span>
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>

        {/* Grounded Footer with Working Modals (hidden in Focus Mode) */}
        {!focusMode && (
          <footer className="border-t border-border bg-surface px-4 py-3.5 sm:px-6">
            <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 text-[12px] text-muted">
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => setFooterModal("privacy")}
                  className="hover:text-brand hover:underline"
                >
                  Privacy
                </button>
                <button
                  type="button"
                  onClick={() => setFooterModal("terms")}
                  className="hover:text-brand hover:underline"
                >
                  Terms
                </button>
                <button
                  type="button"
                  onClick={() => setFooterModal("docs")}
                  className="hover:text-brand hover:underline"
                >
                  Documentation
                </button>
                <button
                  type="button"
                  onClick={() => setFooterModal("security")}
                  className="inline-flex items-center gap-1 font-medium text-confirmed-text hover:underline"
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Zero-Storage Verified
                </button>
              </div>

              <span>
                BriefReady • {settings.studioName} • Local-First Scope Auditor
              </span>
            </div>
          </footer>
        )}
      </div>

      <FooterModals
        activeModal={footerModal}
        onClose={() => setFooterModal(null)}
      />
    </div>
  );
}
