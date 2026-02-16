import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CrisisCompass - AI-Powered Disaster Resource Allocation",
  description: "ML-driven emergency response optimization reducing response time from 40 minutes to 2 minutes",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased">{children}</body>
    </html>
  );
}
