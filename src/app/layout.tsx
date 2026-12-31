import type { Metadata, Viewport } from "next";
import { Space_Grotesk, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import NextTopLoader from "nextjs-toploader";
import { PwaAnimatedSplash } from "@/components/PwaAnimatedSplash";
import { OfflineSyncMount } from "@/components/OfflineSyncMount";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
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
  alternates: {
    canonical: "/",
  },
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
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Naija Pulse OS" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "NAIJA PULSE OS — Live Nigerian Gen Z Agent Swarm",
    description:
      "Real-time 37-state Nigerian intelligence: local news, FX, solar, radio, TV & AI Digital Twin.",
    images: ["/opengraph-image"],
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
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://naija-pulse-os.onrender.com";
  const siteLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: "Naija Pulse OS",
        url: baseUrl,
        potentialAction: {
          "@type": "SearchAction",
          target: `${baseUrl}/states?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "Organization",
        name: "Naija Pulse OS",
        url: baseUrl,
        logo: `${baseUrl}/icon.svg`,
      },
    ],
  };

  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-telemetry-grid font-sans text-slate-100 touch-manipulation selection:bg-emerald-500/30 selection:text-emerald-200">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(siteLd) }}
        />
        <PwaAnimatedSplash />
        <NextTopLoader color="#10b981" height={3} showSpinner={true} shadow="0 0 12px #10b981,0 0 6px #22d3ee" />
        <OfflineSyncMount />
        {children}
      </body>
    </html>
  );
}
