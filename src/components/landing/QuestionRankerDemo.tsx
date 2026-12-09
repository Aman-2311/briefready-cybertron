"use client";

import { useState } from "react";
import styles from "./landing.module.css";

type Priority = "HIGH" | "MEDIUM" | "LOW";

interface RankItem {
  id: string;
  question: string;
  reason: string;
  priority: Priority;
}

const INITIAL_ITEMS: RankItem[] = [
  {
    id: "q-action",
    question: "What single action should visitors take first?",
    reason: "Defines the entire layout and primary button.",
    priority: "HIGH",
  },
  {
    id: "q-date",
    question: "Which exact launch date are we targeting?",
    reason: "Replaces vague phrases like before the festival.",
    priority: "HIGH",
  },
  {
    id: "q-content",
    question: "Who will provide the written text and photos?",
    reason: "Missing content is the top reason launches slip.",
    priority: "MEDIUM",
  },
  {
    id: "q-refs",
    question: "Do you have two reference sites you admire?",
    reason: "Aligns design direction before building pages.",
    priority: "LOW",
  },
];

const PRIORITY_CYCLE: Record<Priority, Priority> = {
  HIGH: "MEDIUM",
  MEDIUM: "LOW",
  LOW: "HIGH",
};

const PRIORITY_WEIGHT: Record<Priority, number> = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

export function QuestionRankerDemo() {
  const [items, setItems] = useState<RankItem[]>(INITIAL_ITEMS);
  const [dragId, setDragId] = useState<string | null>(null);

  function cyclePriority(id: string) {
    setItems((prev) => {
      const updated = prev.map((item) =>
        item.id === id
          ? { ...item, priority: PRIORITY_CYCLE[item.priority] }
          : item
      );
      return [...updated].sort(
        (a, b) => PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]
      );
    });
  }

  function moveCard(index: number, direction: -1 | 1) {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    setItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  }

  function handleDrop(targetId: string) {
    if (!dragId || dragId === targetId) return;
    setItems((prev) => {
      const copy = [...prev];
      const fromIdx = copy.findIndex((i) => i.id === dragId);
      const toIdx = copy.findIndex((i) => i.id === targetId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    });
    setDragId(null);
  }

  return (
    <div className={styles.lpRankList}>
      {items.map((item, idx) => {
        const tagClass =
          item.priority === "HIGH"
            ? styles.lpTagHigh
            : item.priority === "MEDIUM"
            ? styles.lpTagMedium
            : styles.lpTagLow;

        return (
          <div
            key={item.id}
            draggable
            onDragStart={() => setDragId(item.id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => handleDrop(item.id)}
            onDragEnd={() => setDragId(null)}
            className={`${styles.lpRankCard} ${
              dragId === item.id ? styles.lpRankCardDragging : ""
            }`}
          >
            <div className={styles.lpRankLeft}>
              <span className={styles.lpRankNum}>0{idx + 1}</span>
              <div>
                <p className={styles.lpRankQuestion}>{item.question}</p>
                <p className={styles.lpRankReason}>{item.reason}</p>
              </div>
            </div>

            <div className={styles.lpRankControls}>
              <button
                type="button"
                onClick={() => cyclePriority(item.id)}
                className={`${styles.lpTagBtn} ${tagClass}`}
                title="Click to cycle priority"
              >
                {item.priority}
              </button>
              <button
                type="button"
                aria-label="Move question up"
                onClick={() => moveCard(idx, -1)}
                disabled={idx === 0}
                className={styles.lpMoveBtn}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label="Move question down"
                onClick={() => moveCard(idx, 1)}
                disabled={idx === items.length - 1}
                className={styles.lpMoveBtn}
              >
                ↓
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}