import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import NextTopLoader from "nextjs-toploader";
import { PwaAnimatedSplash } from "@/components/PwaAnimatedSplash";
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
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://naija-pulse-os.onrender.com"),
  title: "NAIJA PULSE OS — Live Nigerian Gen Z Agent Swarm & Telemetry",
  description:
    "Open-source real-time mission control for Nigerian Gen Z: live FX & crypto WebSocket, Nigeria airspace radar, solar/weather grid, remote hustles, and multi-agent gist & culture swarm.",
  manifest: "/manifest.webmanifest",
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: "NAIJA PULSE OS — Live Nigerian Gen Z Agent Swarm & Telemetry",
    description:
      "37 States + 774 LGAs live hyper-local news, weather, solar grid, market prices, music/TV/radio, and AI Digital Twin.",
    type: "website",
    locale: "en_NG",
    siteName: "Naija Pulse OS",
    images: [{ url: "/icon.svg", width: 512, height: 512, alt: "Naija Pulse OS" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "NAIJA PULSE OS — Live Nigerian Gen Z Agent Swarm",
    description:
      "Real-time 37-state Nigerian intelligence: local news, FX, solar, radio, TV & AI Digital Twin.",
    images: ["/icon.svg"],
  },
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
        <PwaAnimatedSplash />
        <NextTopLoader color="#10b981" height={3} showSpinner={true} shadow="0 0 12px #10b981,0 0 6px #22d3ee" />
        <OfflineSyncMount />
        {children}
      </body>
    </html>
  );
}
