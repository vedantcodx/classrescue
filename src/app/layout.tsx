import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "SCHEDORA — AI Timetable Recovery",
  description:
    "Fix sudden college timetable disruptions in seconds using voice or text commands with clash-free replacements and instant student notices.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${inter.className} antialiased min-h-screen bg-[#060913] text-slate-100 selection:bg-indigo-500/35 selection:text-white`}
      >
        {children}
      </body>
    </html>
  );
}
