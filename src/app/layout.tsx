import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ClassRescue — AI Timetable Recovery",
  description:
    "Fix sudden college timetable disruptions in seconds with clash-free replacements and instant student notices.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
