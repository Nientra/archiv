import type { Metadata } from "next";
import Link from "next/link";
import { TopBar, ThemeToggle } from "@/components/Chrome";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms for using Archivv to host and share your personal learning portfolio.",
  alternates: { canonical: "/terms" },
};

const UPDATED = "January 1, 2027";

export default function TermsPage() {
  return (
    <>
      <TopBar back="/" title="Home" right={<ThemeToggle />} />
      <article className="mx-auto max-w-[760px] space-y-6 px-4 pb-24 pt-8">
        <header className="border-b pb-5" style={{ borderColor: "var(--line)" }}>
          <h1 className="text-[32px] font-bold tracking-[-0.03em]">Terms of Service</h1>
          <p className="mono mt-2 text-[11px]" style={{ color: "var(--muted)" }}>
            Last updated {UPDATED}
          </p>
        </header>

        <div className="card space-y-5 p-6 text-[14.5px] leading-relaxed" style={{ color: "var(--text-soft)" }}>
          <section className="space-y-2">
            <h2 className="text-[17px] font-semibold" style={{ color: "var(--text)" }}>
              1. Your content
            </h2>
            <p>
              You retain ownership of all proofs, notes, links, and photos you upload to Archivv. By
              setting a proof to Public, you grant us permission to display it on your portfolio, in
              Explore, and in shared link previews.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-[17px] font-semibold" style={{ color: "var(--text)" }}>
              2. Acceptable use &amp; honest proofs
            </h2>
            <p>
              Do not upload illegal, harmful, copyrighted content you do not have permission to share,
              malware links, or impersonate another person. Do not attempt to bypass rate limits,
              scrape private data, or abuse verification endpoints. We may remove reported content or
              suspend accounts that violate these rules.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-[17px] font-semibold" style={{ color: "var(--text)" }}>
              3. Verification disclaimer
            </h2>
            <p>
              Verified badges confirm only that a linked public URL, repository, or profile matched
              automated checks at the time it was checked. Self-attested proofs reflect the author’s
              own claim. Archivv does not independently certify degrees, employment, or awards.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-[17px] font-semibold" style={{ color: "var(--text)" }}>
              4. Availability &amp; liability
            </h2>
            <p>
              Archivv is provided “as is” without warranties of uninterrupted availability. You should
              keep personal backups of important certificates and files; you can export your archive
              from <Link href="/tools" className="font-semibold underline">Tools</Link>.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-[17px] font-semibold" style={{ color: "var(--text)" }}>
              5. Account termination
            </h2>
            <p>
              You may stop using Archivv and permanently delete your account at any time from{" "}
              <Link href="/account" className="font-semibold underline">Account settings</Link>.
            </p>
          </section>
        </div>

        <footer className="flex flex-wrap gap-4 text-[13px]" style={{ color: "var(--muted)" }}>
          <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
          <Link href="/explore" className="hover:underline">Explore</Link>
          <Link href="/" className="hover:underline">Home</Link>
        </footer>
      </article>
    </>
  );
}
