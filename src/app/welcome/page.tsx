import type { Metadata } from "next";
import { LandingPage } from "@/components/landing/LandingPage";

export const metadata: Metadata = {
  title: "BriefReady — Turn Vague Requests Into Clear Briefs",
  description:
    "BriefReady turns vague client messages in English, Hindi, or Marathi into verified project briefs with ranked questions and change tracking.",
};

export default function WelcomePage() {
  return <LandingPage />;
}
