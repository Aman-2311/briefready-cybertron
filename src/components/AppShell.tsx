"use client";

import { useState, type ReactNode } from "react";
import { useTheme } from "./ThemeProvider";
import {
  Moon,
  Sun,
  PanelsTopLeft,
  Bookmark,
  Plug,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { FooterModals, type FooterModalType } from "./FooterModals";
import { ThemeBackdrop } from "./ThemeBackdrop";
import type { ThemeMode } from "@/lib/workspaceStore";

export type AppPageId = "workbench" | "saved" | "integrations" | "settings";

interface AppShellProps {
  inactive?: boolean;
  activePage: AppPageId;
  onNavigate: (page: AppPageId) => void;
  savedCount: number;
  theme: ThemeMode;
  children: ReactNode;
}

export function AppShell({
  inactive,
  activePage,
  onNavigate,
  savedCount,
  theme,
  children,
}: AppShellProps) {
  const { setTheme } = useTheme();
  const [footerModal, setFooterModal] = useState<FooterModalType>(null);

  const navItems: Array<{
    id: AppPageId;
    label: string;
    icon: typeof PanelsTopLeft;
    badge?: number;
  }> = [
    { id: "workbench", label: "Workbench", icon: PanelsTopLeft },
    { id: "saved", label: "Projects", icon: Bookmark, badge: savedCount },
    { id: "integrations", label: "Import & Export", icon: Plug },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <div
      inert={inactive}
      className="workspace-shell flex min-h-screen flex-col bg-page text-body lg:flex-row"
    >
      <ThemeBackdrop theme={theme} />
      <aside className="relative z-10 shrink-0 border-b border-border bg-surface lg:w-[224px] lg:border-r lg:border-b-0">
        <div className="lg:sticky lg:top-0">
          <div className="flex items-center justify-between pr-3">
            <button
              type="button"
              onClick={() => onNavigate("workbench")}
              aria-label="BriefReady workbench"
              className="mx-4 my-3 block rounded-control lg:my-6"
            >
              <BrandLogo size="md" variant="document" />
            </button>
            <button
              type="button"
              className="btn-icon theme-toggle"
              aria-label="Dark theme"
              aria-pressed={theme === "dark"}
              title={theme === "dark" ? "Switch to Minimal" : "Switch to Dark"}
              onClick={() => setTheme(theme === "dark" ? "minimal" : "dark")}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
          <p className="nav-label hidden lg:block">Workspace</p>
          <nav aria-label="Workspace navigation" className="px-3 pb-3">
            <ul className="grid grid-cols-2 gap-1 sm:grid-cols-4 lg:grid-cols-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(item.id)}
                      aria-current={isActive ? "page" : undefined}
                      className={`flex min-h-[44px] w-full items-center justify-between rounded-control px-2 text-[13px] lg:px-3 lg:text-sm font-medium transition-colors ${
                        isActive
                          ? "bg-brand-tint font-semibold text-brand"
                          : "text-secondary hover:bg-surface-subtle hover:text-ink"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 text-left lg:gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{item.label}</span>
                      </span>
                      {typeof item.badge === "number" && item.badge > 0 && (
                        <span
                          className={`rounded-pill px-2 py-0.5 text-xs font-semibold ${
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
      </aside>
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <main className="mx-auto w-full min-w-0 max-w-[1200px] flex-1 px-3 py-5 sm:px-6 lg:py-8">
          {children}
        </main>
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
                Security
              </button>
            </div>

            <span>Projects are saved in this browser</span>
          </div>
        </footer>
      </div>

      <FooterModals
        activeModal={footerModal}
        onClose={() => setFooterModal(null)}
      />
    </div>
  );
}
