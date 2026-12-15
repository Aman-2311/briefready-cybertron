"use client";

import { useState } from "react";
import styles from "./landing.module.css";

export function BeforeAfterSlider() {
  const [split, setSplit] = useState(50);

  return (
    <div className={styles.lpSliderShell}>
      {/* AFTER layer: Clean verified brief PDF preview */}
      <div className={`${styles.lpSliderLayer} ${styles.lpSliderAfter}`}>
        <div className={styles.lpPdfSheet}>
          <p className={styles.lpPaneLabel}>After · Verified Brief PDF</p>
          <h3 style={{ margin: "0 0 0.75rem", fontSize: "1.2rem" }}>
            Bakery Website — Agreed Brief
          </h3>
          <p style={{ margin: "0 0 0.5rem", fontSize: "0.9rem" }}>
            <strong>Confirmed:</strong> Menu section (&ldquo;a menu&rdquo;), WhatsApp
            order button (&ldquo;order button&rdquo;).
          </p>
          <p style={{ margin: "0 0 0.5rem", fontSize: "0.9rem" }}>
            <strong>Agreed via reply:</strong> 4-page layout, client supplies photos.
          </p>
          <p
            style={{
              margin: 0,
              fontSize: "0.86rem",
              color: "var(--lp-muted)",
            }}
          >
            <strong>Still open:</strong> Launch date — To be confirmed.
          </p>
        </div>
      </div>

      {/* BEFORE layer: Raw messy client message clipped by slider */}
      <div
        className={`${styles.lpSliderLayer} ${styles.lpSliderBefore}`}
        style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
      >
        <div style={{ maxWidth: "28rem" }}>
          <p className={styles.lpPaneLabel}>Before · Raw Client Chat</p>
          <p
            style={{
              margin: 0,
              fontSize: "1.08rem",
              lineHeight: 1.65,
              color: "var(--lp-body)",
            }}
          >
            &ldquo;Hi, I want a{" "}
            <span className={styles.lpVagueMark}>modern</span> bakery website{" "}
            <span className={styles.lpVagueMark}>quickly</span>. Add menu and order
            button. Need it{" "}
            <span className={styles.lpVagueMark}>before the festival</span>.{" "}
            <span className={styles.lpVagueMark}>Budget is not a problem</span>.&rdquo;
          </p>
        </div>
      </div>

      {/* Vertical divider + handle */}
      <div
        className={styles.lpSliderDivider}
        style={{ left: `${split}%` }}
        aria-hidden="true"
      >
        <div className={styles.lpSliderKnob}>↔</div>
      </div>

      {/* Accessible range control overlay */}
      <input
        name="brief-comparison"
        type="range"
        min={8}
        max={92}
        value={split}
        aria-label="Compare raw client message and verified brief PDF"
        onChange={(e) => setSplit(Number(e.target.value))}
        className={styles.lpSliderRange}
      />
    </div>
  );
}
