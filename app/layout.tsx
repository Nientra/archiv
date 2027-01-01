import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { TabBar } from "@/components/Chrome";
import FeedbackButton from "@/components/FeedbackButton";
import RouteProgress from "@/components/RouteProgress";

const sans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

const editorial = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-editorial",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  manifest: "/manifest.webmanifest",
  title: {
    default: "Archivv — your learning, archived",
    template: "%s · Archivv",
  },
  description:
    "Archivv is a folder-first personal learning portfolio where every proof names its source — verified against live GitHub repos, LeetCode profiles, and checked links.",
  keywords: [
    "Archivv",
    "learning portfolio",
    "proof of work",
    "verified portfolio",
    "developer portfolio",
    "GitHub portfolio",
    "student portfolio",
  ],
  alternates: { canonical: "/" },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    siteName: "Archivv",
    locale: "en_US",
    title: "Archivv — your learning, archived",
    description:
      "Folders of what you are learning, with proofs that name their source — verified server-side or honestly self-attested.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Archivv — your learning, archived",
    description: "A folder-first personal learning portfolio where every proof names its source.",
  },
};

const themeScript = `(function(){try{var t=localStorage.getItem('archiv-theme');if(t==='dark'){document.documentElement.classList.add('dark')}}catch(e){}})();`;

const siteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Archivv",
  applicationCategory: "PortfolioApplication",
  operatingSystem: "Web",
  description:
    "A folder-first personal learning portfolio where proofs are verified server-side against public GitHub repos, LeetCode profiles, and checked links, or honestly marked self-attested.",
  url: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${editorial.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd) }}
        />
      </head>
      <body>
        <div className="paper min-h-screen">
          <RouteProgress />
          <div className="grain" aria-hidden />
          <div className="shell">{children}</div>
          <FeedbackButton />
          <TabBar />
        </div>
      </body>
    </html>
  );
}
