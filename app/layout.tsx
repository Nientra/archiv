import type { Metadata } from "next";
import "./globals.css";
import { TabBar } from "@/components/Chrome";
import RouteProgress from "@/components/RouteProgress";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://archiv-drab.vercel.app"),
  title: "Archiv — your learning, archived",
  description:
    "A folder-first proof profile: folders of what you are learning, proofs that name their source, and a clear line between what was fetched and what only you can attest.",
  openGraph: {
    title: "Archiv — your learning, archived",
    description: "Folders of what you are learning, with proofs that name their source.",
    type: "profile",
  },
};

const themeScript = `(function(){try{var t=localStorage.getItem('archiv-theme');if(t==='dark'){document.documentElement.classList.add('dark')}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <div className="paper min-h-screen">
          <RouteProgress />
          <div className="grain" aria-hidden />
          <div className="shell">{children}</div>
          <TabBar />
        </div>
      </body>
    </html>
  );
}
