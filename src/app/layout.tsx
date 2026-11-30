import type { Metadata } from "next";
import { Fraunces, Nunito_Sans } from "next/font/google";
import { PageWash } from "@/components/PageWash";
import { PhoneTabs } from "@/components/PhoneTabs";
import "./globals.css";

const display = Fraunces({
  subsets: ["latin"],
  weight: "variable",
  variable: "--font-display",
});

const sans = Nunito_Sans({
  subsets: ["latin"],
  weight: "variable",
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "SikshaSaar",
  description: "Capture today’s classroom moments with your voice.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body>
        <PageWash />
        <div className="page-content">{children}</div>
        <PhoneTabs />
      </body>
    </html>
  );
}
