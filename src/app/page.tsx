import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/LandingPage";

export const metadata: Metadata = {
  title: "BriefReady — Clarity Before Commitment",
  description:
    "Turn client conversations into evidence-backed project briefs, resolve unclear requirements, and review scope changes before they become extra work.",
};

export default function HomePage() {
  return <LandingPage />;
}
