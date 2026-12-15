import { ThemeProvider } from "@/components/ThemeProvider";
import { connection } from "next/server";
import { headers } from "next/headers";
import { THEME_HEADER, validTheme } from "@/lib/browserPreferences";
import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BriefReady — Client Request Auditor",
  description:
    "Turn vague client requests into verified project briefs, flagged risks, and prioritized questions without inventing details.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Production script nonces must be fresh for every document.
  await connection();
  const initialTheme = validTheme((await headers()).get(THEME_HEADER));
  return (
    <html lang="en" data-theme={initialTheme} className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="bg-page font-sans text-body antialiased">
        <ThemeProvider initialTheme={initialTheme}>{children}</ThemeProvider>
      </body>
    </html>
  );
}
