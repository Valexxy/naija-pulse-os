import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import NextTopLoader from "nextjs-toploader";
import { OfflineSyncMount } from "@/components/OfflineSyncMount";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: "#020617",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "NAIJA PULSE OS — Live Nigerian Gen Z Agent Swarm & Telemetry",
  description:
    "Open-source real-time mission control for Nigerian Gen Z: live FX & crypto WebSocket, Nigeria airspace radar, solar/weather grid, remote hustles, and multi-agent gist & culture swarm.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Naija Pulse OS",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-telemetry-grid font-sans text-slate-100 touch-manipulation selection:bg-emerald-500/30 selection:text-emerald-200">
        <NextTopLoader color="#10b981" height={3} showSpinner={true} shadow="0 0 12px #10b981,0 0 6px #22d3ee" />
        <OfflineSyncMount />
        {children}
      </body>
    </html>
  );
}
