import type { Metadata } from "next";
import Link from "next/link";
import { TopBar, ThemeToggle } from "@/components/Chrome";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Archivv handles your account, proofs, photos, and public portfolio visibility.",
  alternates: { canonical: "/privacy" },
};

const UPDATED = "January 1, 2027";

export default function PrivacyPage() {
  return (
    <>
      <TopBar back="/" title="Home" right={<ThemeToggle />} />
      <article className="mx-auto max-w-[760px] space-y-6 px-4 pb-24 pt-8">
        <header className="border-b pb-5" style={{ borderColor: "var(--line)" }}>
          <h1 className="text-[32px] font-bold tracking-[-0.03em]">Privacy Policy</h1>
          <p className="mono mt-2 text-[11px]" style={{ color: "var(--muted)" }}>
            Last updated {UPDATED}
          </p>
        </header>

        <div className="card space-y-5 p-6 text-[14.5px] leading-relaxed" style={{ color: "var(--text-soft)" }}>
          <section className="space-y-2">
            <h2 className="text-[17px] font-semibold" style={{ color: "var(--text)" }}>
              1. What we collect
            </h2>
            <p>
              When you create an Archivv account, we store the profile details you provide (username,
              display name, bio, links, avatar, and banner), the sections, folders, and proofs you add,
              and any photos you upload. If you sign in with GitHub or email, authentication is handled
              by Supabase Auth.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-[17px] font-semibold" style={{ color: "var(--text)" }}>
              2. Public vs. private proofs
            </h2>
            <p>
              Proofs marked <strong>Private</strong> are visible only to you. Proofs marked{" "}
              <strong>Public</strong> appear on your portfolio URL (<code>/u/username</code>), may
              appear on <code>/explore</code>, and can be opened directly via their share link. You can
              also control whether search engines index your profile from your profile settings.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-[17px] font-semibold" style={{ color: "var(--text)" }}>
              3. Third-party verification &amp; storage
            </h2>
            <p>
              When you verify a proof against GitHub, LeetCode, or a public certificate URL, our server
              checks only the public link you supply. We use Supabase for database and media storage and
              Vercel for hosting. We do not sell your personal data or run third-party ad networks.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-[17px] font-semibold" style={{ color: "var(--text)" }}>
              4. Browser storage
            </h2>
            <p>
              We use lightweight local storage in your browser for UI preferences (light/dark theme,
              drafts while composing, and which Explore proofs you have already viewed so the New and
              Seen tabs work smoothly).
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-[17px] font-semibold" style={{ color: "var(--text)" }}>
              5. Export &amp; account deletion
            </h2>
            <p>
              You can export your data from <Link href="/tools" className="font-semibold underline">Tools</Link>{" "}
              and permanently delete your account and associated data at any time from{" "}
              <Link href="/account" className="font-semibold underline">Account settings</Link>.
            </p>
          </section>
        </div>

        <footer className="flex flex-wrap gap-4 text-[13px]" style={{ color: "var(--muted)" }}>
          <Link href="/terms" className="hover:underline">Terms of Service</Link>
          <Link href="/explore" className="hover:underline">Explore</Link>
          <Link href="/" className="hover:underline">Home</Link>
        </footer>
      </article>
    </>
  );
}
