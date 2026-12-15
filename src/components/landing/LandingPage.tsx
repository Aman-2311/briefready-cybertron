"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import styles from "./landing.module.css";

const LiveVagueDemo = dynamic(
  () => import("./LiveVagueDemo").then((m) => m.LiveVagueDemo),
  { ssr: false, loading: () => <div className={styles.lpWidgetBox}>Loading demo…</div> }
);

const QuestionRankerDemo = dynamic(
  () => import("./QuestionRankerDemo").then((m) => m.QuestionRankerDemo),
  { ssr: false, loading: () => <div className={styles.lpWidgetBox}>Loading ranker…</div> }
);

const BeforeAfterSlider = dynamic(
  () => import("./BeforeAfterSlider").then((m) => m.BeforeAfterSlider),
  { ssr: false, loading: () => <div className={styles.lpWidgetBox}>Loading preview…</div> }
);

const PROBLEM_MESSAGE =
  "Make me a modern fashion designer landing page fast, clean look, budget is not a problem, need it before the festival.";

const PROBLEM_VAGUE_TERMS = [
  "modern",
  "fast",
  "clean look",
  "budget is not a problem",
  "before the festival",
];

const WORKFLOW_STEPS = [
  {
    index: "01",
    title: "Understand",
    desc: "Translate Hindi, Marathi, or mixed-language messages into clean English.",
    sample: "Input: “मॉडर्न बेकरी साईट लवकर हवी आहे” → Normalized: Modern bakery website needed soon.",
  },
  {
    index: "02",
    title: "Detect vague words",
    desc: "Spot risky phrases like “fast,” “modern,” or “a flexible budget” instantly.",
    sample: "Flagged terms: “modern” (no style reference) · “quickly” (no launch date).",
  },
  {
    index: "03",
    title: "Verify quotes",
    desc: "Every confirmed requirement stays anchored to the client’s exact words.",
    sample: "Confirmed: Menu section ← verbatim quote “a menu”. Unanswered items stay open.",
  },
  {
    index: "04",
    title: "Ask ranked questions",
    desc: "Send clear multiple-choice questions on WhatsApp or via answer link.",
    sample: "1. What is the main action visitors should take? a) WhatsApp  b) Quote form  c) Not sure",
  },
];

const USE_CASES = [
  {
    role: "Freelancer",
    desc: "Lock scope on WhatsApp before opening Figma or VS Code.",
  },
  {
    role: "Agency",
    desc: "Turn scattered client notes into one verified brief for the team.",
  },
  {
    role: "Student project",
    desc: "Keep mentor expectations, deliverables, and deadlines documented from day one.",
  },
];

const FEATURES_RECAP = [
  {
    title: "Editable brief",
    desc: "Update confirmed details while unanswered fields stay marked To be confirmed.",
  },
  {
    title: "Checklist",
    desc: "Track every deliverable against verbatim quotes from the client.",
  },
  {
    title: "Change tracker",
    desc: "Record client replies with source and date as scope evolves.",
  },
  {
    title: "Scope impact analysis",
    desc: "Spot new additions early and separate confirmed facts from open risks.",
  },
];

function renderHighlightedProblem(text: string) {
  const escapedTerms = PROBLEM_VAGUE_TERMS.map((term) =>
    term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  );
  const regex = new RegExp(`\\b(${escapedTerms.join("|")})\\b`, "gi");
  const parts = text.split(regex);
  return parts.map((part, idx) => {
    const isVague = PROBLEM_VAGUE_TERMS.some(
      (term) => term.toLowerCase() === part.toLowerCase()
    );
    return isVague ? (
      <mark key={idx} className={styles.lpVagueMark}>
        {part}
      </mark>
    ) : (
      <span key={idx}>{part}</span>
    );
  });
}

function RevealBlock({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.16 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`${styles.lpReveal} ${visible ? styles.lpRevealVisible : ""}`}
    >
      {children}
    </div>
  );
}

function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  return (
    <div className={styles.lpThemes} role="group" aria-label="Appearance">
      {(["minimal", "dark"] as const).map(mode => {
        const Icon = mode === "dark" ? Moon : Sun;
        const label = mode === "dark" ? "Dark theme" : "Minimal theme";
        return (
          <button key={mode} type="button" aria-label={label} title={label}
            aria-pressed={theme === mode} onClick={() => setTheme(mode)}>
            <Icon size={18} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

export function LandingPage() {
  const [loaded, setLoaded] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeStep, setActiveStep] = useState(0);
  const [typedLength, setTypedLength] = useState(0);
  const [problemInView, setProblemInView] = useState(false);

  const pinRef = useRef<HTMLElement | null>(null);
  const problemRef = useRef<HTMLElement | null>(null);
  const cursorRef = useRef<HTMLDivElement | null>(null);

  // 1. Brief animated loader + hero entrance
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => {
      setLoaded(true);
      if (reduced) setTypedLength(PROBLEM_MESSAGE.length);
    }, reduced ? 0 : 650);
    return () => window.clearTimeout(timer);
  }, []);

  // 2. Scroll progress indicator + pinned 4-step scroll index
  useEffect(() => {
    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const maxScroll =
          document.documentElement.scrollHeight - window.innerHeight;
        setScrollProgress(maxScroll > 0 ? Math.min(1, window.scrollY / maxScroll) : 0);

        const pinEl = pinRef.current;
        if (pinEl) {
          const rect = pinEl.getBoundingClientRect();
          const travel = Math.max(1, rect.height - window.innerHeight);
          const progress = Math.min(1, Math.max(0, -rect.top / travel));
          const stepIndex = Math.min(
            WORKFLOW_STEPS.length - 1,
            Math.floor(progress * WORKFLOW_STEPS.length)
          );
          setActiveStep(stepIndex);
        }
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // 3. Observe Problem section to trigger typewriter effect
  useEffect(() => {
    const el = problemRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setProblemInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!problemInView) return;
    if (typedLength >= PROBLEM_MESSAGE.length) return;
    const id = window.setTimeout(() => {
      setTypedLength((len) => Math.min(PROBLEM_MESSAGE.length, len + 2));
    }, 28);
    return () => window.clearTimeout(id);
  }, [problemInView, typedLength]);

  // 4. Subtle desktop custom cursor (fine pointers only)
  useEffect(() => {
    const isFine = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!isFine || reduced) return;

    const cursor = cursorRef.current;
    if (!cursor) return;

    let mouseX = -100;
    let mouseY = -100;
    let currentX = -100;
    let currentY = -100;
    let rafId = 0;

    const tick = () => {
      currentX += (mouseX - currentX) * 0.2;
      currentY += (mouseY - currentY) * 0.2;
      cursor.style.transform = `translate3d(${currentX}px, ${currentY}px, 0)`;
      rafId = window.requestAnimationFrame(tick);
    };

    const onMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      cursor.style.opacity = "0.85";
      const interactive = (e.target as HTMLElement | null)?.closest(
        "a, button, input, textarea"
      );
      cursor.classList.toggle(styles.lpCursorActive, Boolean(interactive));
    };

    const onLeave = () => {
      cursor.style.opacity = "0";
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseleave", onLeave);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const currentStep = WORKFLOW_STEPS[activeStep];

  return (
    <div className={styles.lpRoot}>
      {/* Animated first-load screen */}
      <div
        className={`${styles.lpLoader} ${loaded ? styles.lpLoaderHidden : ""}`}
        aria-hidden={loaded}
      >
        <div className={styles.lpLoaderMark}>BR</div>
        <div className={styles.lpLoaderTrack}>
          <div className={styles.lpLoaderBar} />
        </div>
      </div>

      {/* Scroll progress indicator */}
      <div className={styles.lpProgressTrack} aria-hidden="true">
        <div
          className={styles.lpProgressFill}
          style={{ transform: `scaleX(${scrollProgress})` }}
        />
      </div>

      {/* Subtle desktop cursor */}
      <div ref={cursorRef} className={styles.lpCursor} aria-hidden="true" />

      {/* Minimal fixed top bar */}
      <header className={styles.lpNav}>
        <Link href="/" aria-label="BriefReady" className={styles.lpBrand}>
          <span className={styles.lpLogoBox}>BR</span>
          <span>BriefReady</span>
        </Link>
        <div className={styles.lpNavActions}>
          <ThemeSwitch />
          <a href="#try-live" className={styles.lpBtnGhost}>
            Live Demo
          </a>
          <Link
            href="/workspace"
            className={styles.lpBtnPrimary}
          >
            Get Started
          </Link>
        </div>
      </header>

      <main>
        {/* 1. HERO */}
        <section className={styles.lpSection}>
          <div
            className={`${styles.lpContainer} ${styles.lpHeroEntrance} ${
              loaded ? styles.lpHeroReady : ""
            }`}
          >
            <span className={styles.lpEyebrow}>BriefReady · Scope Clarity</span>
            <h1 className={styles.lpHeroTitle}>
              Turn vague requests into clear briefs.
            </h1>
            <div className={styles.lpHeroFooter}>
              <div style={{ display: "grid", gap: "1.25rem" }}>
                <p className={styles.lpSubtext}>
                  Understand messy client messages in English, Hindi, or
                  Marathi—before work begins.
                </p>
                <div>
                  <Link
                    href="/workspace"
                    className={styles.lpBtnPrimary}
                  >
                    Get Started
                  </Link>
                </div>
              </div>
              <span className={styles.lpScrollHint}>
                <span className={styles.lpScrollDot} />
                Scroll to explore
              </span>
            </div>
          </div>
        </section>

        {/* 2. THE PROBLEM */}
        <section ref={problemRef} className={styles.lpSection}>
          <div className={styles.lpContainer}>
            <RevealBlock>
              <span className={styles.lpEyebrow}>01 · The Problem</span>
              <h2 className={styles.lpSectionTitle}>
                Every messy project starts here.
              </h2>
              <p className={styles.lpSubtext}>
                Vague words hide scope traps until the deadline hits.
              </p>

              <div className={styles.lpChatFrame}>
                <div className={styles.lpChatMeta}>
                  <span>Incoming Client Message</span>
                  <span>Unverified</span>
                </div>
                <p className={styles.lpChatQuote}>
                  &ldquo;
                  {renderHighlightedProblem(PROBLEM_MESSAGE.slice(0, typedLength))}
                  {typedLength < PROBLEM_MESSAGE.length && (
                    <span className={styles.lpCaret} aria-hidden="true" />
                  )}
                  &rdquo;
                </p>
                <div className={styles.lpFlagRow}>
                  <span className={styles.lpFlagChip}>No exact deadline</span>
                  <span className={styles.lpFlagChip}>No style reference</span>
                  <span className={styles.lpFlagChip}>Undefined budget</span>
                </div>
              </div>
            </RevealBlock>
          </div>
        </section>

        {/* 3. HOW IT WORKS (Pinned 4-step scroll sequence) */}
        <section ref={pinRef} className={styles.lpPinTrack}>
          <div className={styles.lpPinStage}>
            <div className={styles.lpContainer}>
              <span className={styles.lpEyebrow}>02 · How It Works</span>
              <h2 className={styles.lpSectionTitle}>
                Four quiet steps to clarity.
              </h2>

              <div className={styles.lpStepGrid}>
                <div className={styles.lpStepList}>
                  {WORKFLOW_STEPS.map((step, idx) => (
                    <button
                      key={step.index}
                      type="button"
                      onClick={() => setActiveStep(idx)}
                      className={`${styles.lpStepBtn} ${
                        activeStep === idx ? styles.lpStepBtnActive : ""
                      }`}
                    >
                      <span className={styles.lpStepIndex}>{step.index}</span>
                      <span className={styles.lpStepName}>{step.title}</span>
                    </button>
                  ))}
                </div>

                <div className={styles.lpStepCard}>
                  <div>
                    <span className={styles.lpEyebrow}>
                      Step {currentStep.index} of 04
                    </span>
                    <h3 className={styles.lpCardTitle}>{currentStep.title}</h3>
                    <p className={styles.lpSubtext}>{currentStep.desc}</p>
                  </div>
                  <div className={styles.lpStepVisual}>{currentStep.sample}</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. INTERACTIVE WIDGET A: TRY IT LIVE */}
        <section id="try-live" className={styles.lpSection}>
          <div className={styles.lpContainer}>
            <RevealBlock>
              <span className={styles.lpEyebrow}>03 · Interactive Demo</span>
              <h2 className={styles.lpSectionTitle}>Try it live.</h2>
              <p className={styles.lpSubtext}>
                Type any messy request to highlight vague words and see a
                follow-up question.
              </p>
              <LiveVagueDemo />
            </RevealBlock>
          </div>
        </section>

        {/* 5. INTERACTIVE WIDGET B: QUESTION RANKER */}
        <section className={styles.lpSection}>
          <div className={styles.lpContainer}>
            <RevealBlock>
              <span className={styles.lpEyebrow}>04 · Question Ranker</span>
              <h2 className={styles.lpSectionTitle}>Ask what matters first.</h2>
              <p className={styles.lpSubtext}>
                Click priority badges or drag cards to reorder clarifying
                questions.
              </p>
              <QuestionRankerDemo />
            </RevealBlock>
          </div>
        </section>

        {/* 6. INTERACTIVE WIDGET C: BEFORE / AFTER SLIDER */}
        <section className={styles.lpSection}>
          <div className={styles.lpContainer}>
            <RevealBlock>
              <span className={styles.lpEyebrow}>05 · Before &amp; After</span>
              <h2 className={styles.lpSectionTitle}>
                From raw chat to verified PDF.
              </h2>
              <p className={styles.lpSubtext}>
                Drag the slider to compare a messy message with a structured
                brief.
              </p>
              <BeforeAfterSlider />
            </RevealBlock>
          </div>
        </section>

        {/* 7. REAL-WORLD USE CASES */}
        <section className={styles.lpSection}>
          <div className={styles.lpContainer}>
            <RevealBlock>
              <span className={styles.lpEyebrow}>06 · Real-World Use</span>
              <h2 className={styles.lpSectionTitle}>
                Built for real client work.
              </h2>
              <div className={styles.lpUseRail}>
                {USE_CASES.map((item, idx) => (
                  <article key={item.role} className={styles.lpUseCard}>
                    <span className={styles.lpStepIndex}>0{idx + 1}</span>
                    <div>
                      <h3 className={styles.lpCardTitle}>{item.role}</h3>
                      <p className={styles.lpCardText}>{item.desc}</p>
                    </div>
                  </article>
                ))}
              </div>
            </RevealBlock>
          </div>
        </section>

        {/* 8. FEATURES RECAP */}
        <section className={styles.lpSection}>
          <div className={styles.lpContainer}>
            <RevealBlock>
              <span className={styles.lpEyebrow}>07 · Capabilities</span>
              <h2 className={styles.lpSectionTitle}>
                Everything you need. Nothing extra.
              </h2>
              <div className={styles.lpFeatureGrid}>
                {FEATURES_RECAP.map((feat) => (
                  <article key={feat.title} className={styles.lpFeatureItem}>
                    <h3 className={styles.lpCardTitle}>{feat.title}</h3>
                    <p className={styles.lpCardText}>{feat.desc}</p>
                  </article>
                ))}
              </div>
            </RevealBlock>
          </div>
        </section>

        {/* 9. FINAL CTA & FOOTER */}
        <section className={styles.lpCtaSection}>
          <div className={styles.lpContainer}>
            <RevealBlock>
              <span className={styles.lpEyebrow}>Ready when you are</span>
              <h2 className={styles.lpHeroTitle}>Start clear.</h2>
              <p className={styles.lpSubtext} style={{ marginTop: "1.25rem" }}>
                Open BriefReady in your browser. No login, no setup.
              </p>
              <div style={{ marginTop: "2rem" }}>
                <Link
                  href="/workspace"
                  className={styles.lpBtnPrimary}
                >
                  Get Started
                </Link>
              </div>
            </RevealBlock>
          </div>

          <footer className={`${styles.lpContainer} ${styles.lpFooter}`}>
            <span className={styles.lpBrand}>
              <span className={styles.lpLogoBox}>BR</span>
              BriefReady
            </span>
            <span>Browser-first project brief clarity · Local storage only</span>
          </footer>
        </section>
      </main>
    </div>
  );
}
