import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Project Questions — BriefReady",
  robots: {
    index: false,
    follow: false,
  },
  referrer: "no-referrer",
};

export default function AnswerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}