import Image from "next/image";
import { ArrowLeft, ArrowRight, Expand } from "lucide-react";
import { followStages } from "./motion";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "../ThemeProvider";
import s from "./landing.module.css";

const screens = {
  requirements: [650, "Requirements", "Bike shop request in English and Hindi beside confirmed revisions, unclear style and missing hosting responsibility"],
  clarify: [951, "Question review", "Priority question about payment with the client reply mapped to Pay at the shop"],
  reply: [855, "Recorded reply", "Applied client answer confirming payment at the shop"],
  baseline: [1318, "Agreed brief · v1", "Website and booking for ₹45,000, delivery on 15 February 2027, payment decision and dashboard exclusion"],
  comparison: [650, "Changes against v1", "Razorpay addition and proposed budget change from ₹45,000 to ₹55,000"],
  proposal: [475, "Pending client approval", "Client request including the ₹10,000 fee in the revised total with no deadline change"],
  history: [696, "Approval history", "Recorded approval and retained v1 compared with v2 showing the budget and Razorpay addition"],
  brief: [1440, "Project brief · v2", "Revised ₹55,000 brief with three deliverables, dashboard exclusion and document export controls"],
} as const;

export type Screen = keyof typeof screens;

export function ProductFrame({ screen, hero = false, detail = false }: {
  screen: Screen; hero?: boolean; detail?: boolean;
}) {
  const { theme } = useTheme();
  const viewport = useRef<HTMLDivElement>(null);
  useEffect(() => {
    viewport.current?.scrollTo(0, 0);
  }, [screen]);
  const [height, label, alt] = screens[screen];
  const src = `/product/${theme}/${screen}.webp`;
  const imageHeight = screen === "clarify" && theme === "dark" ? 949 : height;
  return (
    <figure className={s.preview} data-hero={hero} data-detail={detail} data-screen={screen}>
      <figcaption>
        <span aria-hidden="true">● ● ●</span>
        {hero ? "Sample project · " : ""}{label}
        <a href={src} aria-label={`Open full-size image of ${label}`}>
          <Expand size={16} aria-hidden="true" />
        </a>
      </figcaption>
      <div className={s.viewport} ref={viewport} tabIndex={detail ? undefined : 0}
        role="group" aria-label={`${label} screenshot`}>
        <Image src={src} width={950} height={imageHeight} alt={alt}
          onLoad={hero ? undefined : event => {
            const image = event.currentTarget;
            if (image.animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
              image.animate([{ opacity: .76 }, { opacity: 1 }], { duration: 300, easing: "ease-out" });
            }
          }}
          unoptimized loading={hero ? "eager" : "lazy"} fetchPriority={hero ? "high" : "auto"} />
      </div>
    </figure>
  );
}

const steps = [
  ["Audit", "Find what was actually requested.", "Trace two revision rounds to the original message. “Modern” still needs a reference. Hosting hasn’t come up yet.", "requirements"],
  ["Clarify", "Ask before you assume.", "Ask how customers will pay. Check the returned answer against the sent question before recording it.", "clarify"],
  ["Agree", "Establish a shared scope.", "Confirm the site and repair booking for ₹45,000 by 15 February. Keep the dashboard out of scope.", "baseline"],
  ["Compare", "See exactly what changed.", "Online payments add ₹10,000 in this proposal. Check the old and new totals before asking for approval.", "comparison"],
  ["Deliver", "Keep a brief you can refer back to.", "Once client approval is recorded, compare versions and export the updated brief. The original agreement stays in history.", "brief"],
] as const;

export function Walkthrough() {
  const panel = useRef<HTMLDivElement>(null);
  const [manual, setManual] = useState(false);
  const [index, setIndex] = useState(0);
  const [showRelated, setShowRelated] = useState(false);
  useEffect(() => {
    if (panel.current) return followStages(panel.current, manual, steps.length, setIndex);
  }, [manual]);

  function select(stage: number) {
    setManual(true);
    setIndex(stage);
    setShowRelated(false);
  }
  const [name, title, description, screen] = steps[index];
  const related = screen === "clarify" ? "reply" : screen === "brief" ? "history" : null;
  const move = (offset: number) => select((index + offset + steps.length) % steps.length);
  return (
    <div ref={panel} className={s.lpContainer}>
      <span className={s.lpEyebrow}>How it works · Bike shop example</span>
      <div className={s.stageNav} role="group" aria-label="Project stages">
        {steps.map(([stage], i) => (
          <button key={stage} type="button" aria-pressed={index === i} onClick={() => select(i)}>
            {stage}
          </button>
        ))}
        <button type="button" className={s.follow} aria-pressed={!manual}
          onClick={() => { setShowRelated(false); setManual(!manual); }}>
          Follow scroll
        </button>
      </div>
      <div className={s.tour}>
        <div>
          <div aria-live={manual ? "polite" : "off"} aria-atomic="true">
            <span className={s.lpEyebrow}>0{index + 1} / 05 · {name}</span>
            <h2 className={s.lpSectionTitle}>{title}</h2>
            <p>{description}</p>
          </div>
          <div className={s.arrows}>
            <button type="button" onClick={() => move(-1)} aria-label="Previous stage"><ArrowLeft /></button>
            <button type="button" onClick={() => move(1)} aria-label="Next stage"><ArrowRight /></button>
            {related && (
              <button type="button" onClick={() => { setManual(true); setShowRelated(!showRelated); }}>
                {showRelated ? screens[screen][1] : screens[related][1]}
              </button>
            )}
          </div>
        </div>
        <ProductFrame screen={showRelated && related ? related : screen} />
      </div>
      <p className={s.caption}>Sample project with simulated analysis, replies and approval. Open any preview for the full image.</p>
    </div>
  );
}

const review = [
  ["Compare with v1", "comparison"],
  ["Review proposal", "proposal"],
  ["Inspect approved v2", "history"],
] as const;

export function ScopeGallery() {
  const [selected, select] = useState<Screen>("proposal");
  return (
    <div className={s.gallery}>
      <div className={s.stageNav} role="group" aria-label="Scope review examples">
        {review.map(([label, screen]) =>
          <button key={screen} type="button" aria-pressed={selected === screen}
            onClick={() => select(screen)}>{label}</button>)}
      </div>
      <ProductFrame screen={selected} />
      <p className={s.caption}>The approval record documents a manual decision. It cannot authenticate a signature.</p>
    </div>
  );
}
