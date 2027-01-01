import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "30-Day Proof Log",
  description: "Track your last 30 days of learning proofs with zero fake gamification on Archivv.",
  alternates: { canonical: "/challenges" },
};

export default function ChallengesLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
