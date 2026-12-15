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

import { ProblemStories, ScopeStory, Capabilities, UseCases, Trust, FAQ } from "./Stories";

const WORKFLOW_STEPS = [
  { index: "01", title: "Audit", desc: "Find what was actually requested. Separate supported requirements from context, unclear wording and missing decisions.", sample: "“We need repair booking.” Online payment hasn’t been mentioned." },
  { index: "02", title: "Clarify", desc: "Ask before you assume. Share prioritized questions, then review the returned answers.", sample: "Will customers pay online or at the shop?" },
  { index: "03", title: "Agree", desc: "Record deliverables, exclusions, decisions, budget and deadline. Confirm the baseline once you agree.", sample: "Website and repair booking for ₹45,000. Customers pay in store." },
  { index: "04", title: "Compare", desc: "Check a follow-up against the baseline or latest approved scope. Review cost and timing before requesting approval.", sample: "Online payments would add ₹10,000. The proposal is still pending." },
  { index: "05", title: "Deliver", desc: "Revisit recorded approvals, compare versions and export the brief you’ll work from.", sample: "After approval, compare the original booking flow with the revised payment scope." },
];

function ThemeSwitch() {
  const { theme, setTheme } = useTheme();
  return (
    <div className={styles.lpThemes} role="group" aria-label="Appearance">
      <button className={styles.compactTheme} type="button" aria-label="Dark theme"
        aria-pressed={theme === "dark"} onClick={() => setTheme(theme === "dark" ? "minimal" : "dark")}>
        {theme === "dark" ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
      </button>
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
          <a href="#faq">FAQ</a>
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
  const currentStep = WORKFLOW_STEPS[activeStep];
  return (
    <div className={styles.lpRoot}>
      <Navigation />
      <main>
        <Hero />
        <ProblemStories />
        <section id="try-live" className={styles.lpSection}>
          <div className={styles.lpContainer}>
            <span className={styles.lpEyebrow}>Local, rule-based preview</span>
            <h2 className={styles.lpSectionTitle}>How clear is your client’s request?</h2>
            <p className={styles.lpSubtext}>Try a sample or write your own. This demo looks for a few common phrases in your browser. A clean result can still leave important questions unanswered.</p>
            <LiveVagueDemo />
            <Link href="/workspace" className={styles.textLink}>Review a request in the workspace →</Link>
          </div>
        </section>

        <section id="workflow" className={styles.lpSection}>
          <div className={styles.lpContainer}>
            <span className={styles.lpEyebrow}>How it works</span>
            <h2 className={styles.lpSectionTitle}>
              From the first message to the final brief.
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

              <div className={styles.lpStepCard} aria-live="polite">
                <div>
                  <span className={styles.lpEyebrow}>
                    Step {currentStep.index} of 05
                  </span>
                  <h3 className={styles.lpCardTitle}>{currentStep.title}</h3>
                  <p className={styles.lpSubtext}>{currentStep.desc}</p>
                </div>
                <div className={styles.lpStepVisual}>{currentStep.sample}</div>
              </div>
            </div>
          </div>
        </section>

        <section className={styles.lpSection}>
          <div className={styles.lpContainer}>
            <span className={styles.lpEyebrow}>Try the review process</span>
            <h2 className={styles.lpSectionTitle}>Ask what matters first.</h2>
            <p className={styles.lpSubtext}>Change a priority or move a question up the list. Which answer would change your quote?</p>
            <QuestionRankerDemo />
            <h3 className={styles.bridge}>See what makes it into the brief.</h3>
            <p className={styles.lpSubtext}>Move the slider to compare the original message with a structured example.</p>
            <BeforeAfterSlider />
          </div>
        </section>
        <ScopeStory />
        <Capabilities />
        <UseCases />
        <Trust />
        <FAQ />
        <section className={styles.lpCtaSection}>
          <div className={styles.lpContainer}>
            <h2 className={styles.lpSectionTitle}>Start with clarity.<br />Build with confidence.</h2>
            <p>Your next client message deserves more than guesswork.</p>
            <div className={styles.actions}>
              <Link className={styles.lpBtnPrimary} href="/workspace">Create your first brief</Link>
              <a className={styles.lpBtnGhost} href="#try-live">Explore live demo</a>
            </div>
            <p>No account required.</p>
          </div>
        </section>
      </main>
      <footer className={styles.footer}>
        <div><BrandLogo /><p>Evidence-backed briefs and scope review for client projects.</p></div>
        <div>
          <b>Product</b>
          <a href="#product">Product overview</a>
          <a href="#workflow">How it works</a>
          <a href="#try-live">Live demo</a>
          <Link href="/workspace">Get started</Link>
        </div>
        <div>
          <b>Resources</b>
          <a href="#faq">FAQ</a>
          <a href="#privacy">Privacy information</a>
          <a href="https://github.com/Aman-2311/briefready-cybertron">GitHub repository</a>
        </div>
        <div><b>Project</b><p>Built by Team Cybertron<br />CodeElitePune · Round 3</p></div>
      </footer>
    </div>
  );
}
