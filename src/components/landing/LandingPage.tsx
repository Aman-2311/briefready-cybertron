"use client";

import { useTheme } from "@/components/ThemeProvider";
import Image from "next/image";
import { BrandLogo } from "../BrandLogo";
import { ArrowRight, Menu, X, Check, Expand, Moon, Sun } from "lucide-react";
import { LiveVagueDemo } from "./LiveVagueDemo";
import { QuestionRankerDemo } from "./QuestionRankerDemo";
import { BeforeAfterSlider } from "./BeforeAfterSlider";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import styles from "./landing.module.css";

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

function Navigation() {
  const [open, setOpen] = useState(false);
  const [raised, setRaised] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const scroll = () => setRaised(window.scrollY > 8);
    scroll();
    window.addEventListener("scroll", scroll, { passive: true });
    return () => window.removeEventListener("scroll", scroll);
  }, []);

  return (
    <header className={styles.lpNav} data-raised={raised}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={event => {
        if (open && event.key === "Escape") {
          setOpen(false);
          toggle.current?.focus();
        }
      }}>
      <div className={styles.navInner}>
        <Link href="/" aria-label="BriefReady" className={styles.lpBrand} onClick={() => setOpen(false)}>
          <BrandLogo />
        </Link>
        <div className={styles.lpNavActions}>
          <ThemeSwitch />
          <Link href="/workspace" className={styles.lpBtnPrimary}>Get started</Link>
          <button ref={toggle} className={styles.menuToggle} type="button"
            aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}
            aria-controls="landing-links" onClick={() => setOpen(!open)}>
            {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
        <nav id="landing-links" aria-label="Main" className={styles.links} data-open={open}
          onClick={() => setOpen(false)}>
          <a href="#product">Product</a>
          <a href="#workflow">How it works</a>
          <a href="#use-cases">Use cases</a>
          <a href="#try-live">Live demo</a>
        </nav>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className={styles.hero}>
      <span className={styles.lpEyebrow}>CLIENT REQUIREMENTS &amp; SCOPE MANAGEMENT</span>
      <h1 className={styles.lpHeroTitle}>
        Know what you&apos;re building{" "}
        <span>before you start building it.</span>
      </h1>
      <p>Turn messy client conversations into evidence-backed briefs, resolve missing details, and review scope changes before they become extra work.</p>
      <div className={styles.actions}>
        <Link className={styles.lpBtnPrimary} href="/workspace">
          Create your first brief <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <a className={styles.lpBtnGhost} href="#try-live">Explore live demo</a>
      </div>
      <ul className={styles.signals}>
        {["No account required", "Multilingual input", "Traceable requirements"].map(label =>
          <li key={label}><Check size={15} aria-hidden="true" />{label}</li>)}
      </ul>
      <figure id="product" className={styles.preview}>
        <figcaption>
          <span aria-hidden="true">● ● ●</span>
          Sample project · Requirements
          <a href="/product/hero-requirements.webp" aria-label="Open full-size sample project">
            <Expand size={16} aria-hidden="true" />
          </a>
        </figcaption>
        <Image src="/product/hero-requirements.webp" width={1360} height={880}
          alt="Bike shop brief with original client quotes beside confirmed revisions, unclear design direction and missing hosting responsibility"
          unoptimized preload />
      </figure>
    </section>
  );
}

export function LandingPage() {
  const [activeStep, setActiveStep] = useState(0);
  const pinRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const track = pinRef.current;
    const stage = track?.firstElementChild;
    if (!track || !stage) return;
    const scroll = () => {
      const rect = track.getBoundingClientRect();
      if (rect.top > 96 || rect.bottom < 0) return;
      const style = getComputedStyle(stage);
      if (style.position !== "sticky") return;
      const travel = rect.height - stage.clientHeight;
      if (travel <= 0) return;
      const progress = Math.min(1, Math.max(0, (parseFloat(style.top) - rect.top) / travel));
      setActiveStep(Math.min(WORKFLOW_STEPS.length - 1, Math.floor(progress * WORKFLOW_STEPS.length)));
    };
    window.addEventListener("scroll", scroll, { passive: true });
    return () => window.removeEventListener("scroll", scroll);
  }, []);

  const currentStep = WORKFLOW_STEPS[activeStep];
  return (
    <div className={styles.lpRoot}>
      <Navigation />
      <main>
        <Hero />
        <section className={styles.lpSection}>
          <div className={styles.lpContainer}>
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
                  {renderHighlightedProblem(PROBLEM_MESSAGE)}
                  &rdquo;
                </p>
                <div className={styles.lpFlagRow}>
                  <span className={styles.lpFlagChip}>No exact deadline</span>
                  <span className={styles.lpFlagChip}>No style reference</span>
                  <span className={styles.lpFlagChip}>Undefined budget</span>
                </div>
              </div>
          </div>
        </section>

        {/* 3. HOW IT WORKS (Pinned 4-step scroll sequence) */}
        <section id="workflow" ref={pinRef} className={styles.lpPinTrack}>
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
                      aria-pressed={activeStep === idx}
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
              <span className={styles.lpEyebrow}>03 · Interactive Demo</span>
              <h2 className={styles.lpSectionTitle}>Try it live.</h2>
              <p className={styles.lpSubtext}>
                Type any messy request to highlight vague words and see a
                follow-up question.
              </p>
              <LiveVagueDemo />
          </div>
        </section>

        {/* 5. INTERACTIVE WIDGET B: QUESTION RANKER */}
        <section className={styles.lpSection}>
          <div className={styles.lpContainer}>
              <span className={styles.lpEyebrow}>04 · Question Ranker</span>
              <h2 className={styles.lpSectionTitle}>Ask what matters first.</h2>
              <p className={styles.lpSubtext}>
                Click priority badges or drag cards to reorder clarifying
                questions.
              </p>
              <QuestionRankerDemo />
          </div>
        </section>

        {/* 6. INTERACTIVE WIDGET C: BEFORE / AFTER SLIDER */}
        <section className={styles.lpSection}>
          <div className={styles.lpContainer}>
              <span className={styles.lpEyebrow}>05 · Before &amp; After</span>
              <h2 className={styles.lpSectionTitle}>
                From raw chat to verified PDF.
              </h2>
              <p className={styles.lpSubtext}>
                Drag the slider to compare a messy message with a structured
                brief.
              </p>
              <BeforeAfterSlider />
          </div>
        </section>

        {/* 7. REAL-WORLD USE CASES */}
        <section id="use-cases" className={styles.lpSection}>
          <div className={styles.lpContainer}>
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
          </div>
        </section>

        {/* 8. FEATURES RECAP */}
        <section className={styles.lpSection}>
          <div className={styles.lpContainer}>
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
          </div>
        </section>

        {/* 9. FINAL CTA & FOOTER */}
        <section className={styles.lpCtaSection}>
          <div className={styles.lpContainer}>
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
