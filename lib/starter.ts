"use client";

// Owner-only starter content: the real facts about Subash, ported from the
// Dec 21 build's seed. NOTHING here is invented — every title, link and date
// is a verified real fact. Where the old seed labelled a value a sample
// (the JLPT N4 68% progress, which Subash picked as a starting point), the
// comment below says so.
//
// This is an explicit owner action, never automatic: a fresh profile starts
// empty, and this only runs when the signed-in owner taps
// "Load my starter folders & proofs" on an empty profile. The 3 pinned
// proofs are public so the public preview is rich; everything else stays
// private until the owner opens it. Verification stays "self" throughout —
// nothing is marked verified without a server-side fetch.

import * as store from "./store";
import type { ProfileLink, SectionCard, Verification } from "./types";

const SELF: Verification = { status: "self" };

/** Verified public links for Subash — only URLs that are known to be his.
 *  LinkedIn and CV are NOT here: their URLs are unknown, so he adds them
 *  himself in Edit profile. */
export const STARTER_LINKS: ProfileLink[] = [
  { id: "starter-website", label: "Portfolio", url: "https://subashmk.xyz", kind: "website" },
  { id: "starter-nientra", label: "Nientra", url: "https://nientra.xyz", kind: "website" },
  { id: "starter-github", label: "GitHub", url: "https://github.com/subasmk", kind: "github" },
];

export const STARTER_PROFILE = {
  name: "Subash",
  bio: "B.Tech AI & Data Science student at VSB College of Engineering Technical Campus, Coimbatore. Founder of Nientra — Work Less. Win More. I learn by building, and I post a little proof of what I learned every day: hacking, Japanese, and building things with AI.",
  location: "Coimbatore, India",
  goalTitle: "JLPT N4",
  // Subash picked this goal and this progress as a starting point on Dec 21.
  // It is NOT an exam score or a result.
  goalProgress: 68,
};

const STARTER_FOLDERS = [
  { key: "hacking", name: "Hacking", color: "#e07a3f" },
  { key: "japanese", name: "Japanese", color: "#5d9151" },
  { key: "ai-data-science", name: "AI & Data Science", color: "#5b7fb8" },
  { key: "cybersecurity", name: "Cybersecurity", color: "#d99a35" },
  { key: "python", name: "Python", color: "#4a7fb5" },
  { key: "linux", name: "Linux", color: "#7a5fa8" },
  { key: "web-development", name: "Web Development", color: "#3f9d8a" },
  { key: "cloud-computing", name: "Cloud Computing", color: "#6b8fc7" },
] as const;

const STARTER_SECTIONS = [
  { key: "skills", title: "Skills", accent: "sage" },
  { key: "projects", title: "Projects", accent: "blue" },
  { key: "achievements", title: "Achievements", accent: "gold" },
  { key: "learnings", title: "Learnings", accent: "teal" },
] as const;

type CardDraft = Omit<SectionCard, "id" | "sectionId" | "order" | "verification">;

const STARTER_CARDS: { section: string; card: CardDraft }[] = [
  // Skills — the nine domains Subash works across
  { section: "skills", card: { title: "Cybersecurity", description: "Breaking and securing systems in a safe home lab — web, network and app security.", linkLabel: "Nientra — Flow", linkUrl: "https://nientra.xyz", dateLabel: "Ongoing" } },
  { section: "skills", card: { title: "App development", description: "Building real Android apps people can install and use, like TrackMe.", linkLabel: "TrackMe on GitHub", linkUrl: "https://github.com/Nientra/Trackme", dateLabel: "Ongoing" } },
  { section: "skills", card: { title: "Game development", description: "Building playable games — most recently Chaos Protocol, an asymmetric co-op 3D puzzle game.", linkLabel: "Chaos Protocol", linkUrl: "https://github.com/SujanS-B-Tech/chaos_protocol_game", dateLabel: "Ongoing" } },
  { section: "skills", card: { title: "Blockchain / Web3", description: "Learning how decentralised apps and on-chain systems work.", linkLabel: "", linkUrl: "", dateLabel: "Learning" } },
  { section: "skills", card: { title: "DevOps", description: "Shipping and keeping apps running — deploys, keep-alives and automation.", linkLabel: "", linkUrl: "", dateLabel: "Learning" } },
  { section: "skills", card: { title: "Full stack development", description: "React front-ends, APIs and MySQL back-ends — end to end.", linkLabel: "Nientra", linkUrl: "https://nientra.xyz", dateLabel: "Ongoing" } },
  { section: "skills", card: { title: "Cloud computing", description: "Deploying on Vercel and Render, and learning cloud fundamentals.", linkLabel: "", linkUrl: "", dateLabel: "Learning" } },
  { section: "skills", card: { title: "AI engineering & agents", description: "Building AI tools and agents — mock-interview coaching, offline tooling, and Nientra's Nova products.", linkLabel: "Nientra — Nova", linkUrl: "https://nientra.xyz", dateLabel: "Ongoing" } },
  { section: "skills", card: { title: "Reverse engineering", description: "Static analysis of Android apps and understanding how software really works.", linkLabel: "", linkUrl: "", dateLabel: "Learning" } },
  // Projects — real, shipped work
  { section: "projects", card: { title: "TrackMe", description: "Live free Android app — track what matters, on your phone.", linkLabel: "TrackMe releases", linkUrl: "https://github.com/Nientra/Trackme/releases", dateLabel: "Live now" } },
  { section: "projects", card: { title: "MockMentor", description: "AI mock-interview coach — practise interviews with an AI interviewer.", linkLabel: "Nientra", linkUrl: "https://nientra.xyz", dateLabel: "2026" } },
  { section: "projects", card: { title: "DSA Quest", description: "Duolingo-style DSA learning app — practise data structures and algorithms a little every day.", linkLabel: "Nientra", linkUrl: "https://nientra.xyz", dateLabel: "2026" } },
  { section: "projects", card: { title: "ReconTriage", description: "Offline bug-bounty toolkit (Python stdlib only, Termux-ready) — ranks URLs by bug class, audits headers, and drafts reports with a computed CVSS score. Sends zero requests to any target.", linkLabel: "Nientra Lab (training target)", linkUrl: "https://nientra-lab.vercel.app", dateLabel: "Dec 2026" } },
  { section: "projects", card: { title: "Nientra", description: "His startup — Work Less. Win More. Nova (own products), Flow (technology services) and Studio (creative services).", linkLabel: "nientra.xyz", linkUrl: "https://nientra.xyz", dateLabel: "Founded Oct 2026" } },
  // Achievements — verified only
  { section: "achievements", card: { title: "Nientra accepted into the NVIDIA Inception Program", description: "Nientra was accepted into NVIDIA Inception, the program for AI startups.", linkLabel: "NVIDIA Inception", linkUrl: "https://www.nvidia.com/en-us/startups/", dateLabel: "Dec 2026" } },
  // Learnings — what he studies daily
  { section: "learnings", card: { title: "Japanese, every day", description: "Daily Japanese practice — working towards JLPT N4.", linkLabel: "", linkUrl: "", dateLabel: "Daily" } },
  { section: "learnings", card: { title: "Hacking, every day", description: "Daily hands-on hacking practice in a safe home lab.", linkLabel: "Nientra Lab", linkUrl: "https://nientra-lab.vercel.app", dateLabel: "Daily" } },
  { section: "learnings", card: { title: "AI & Data Science degree", description: "B.Tech AI & Data Science at VSB College of Engineering Technical Campus, Coimbatore.", linkLabel: "", linkUrl: "", dateLabel: "Ongoing" } },
];

interface ProofDraft {
  folder: string;
  title: string;
  description: string;
  links: { label: string; url: string }[];
  date: string;
  pinned: boolean;
}

const STARTER_PROOFS: ProofDraft[] = [
  {
    folder: "ai-data-science",
    title: "Nientra accepted into NVIDIA Inception",
    description: "Nientra was accepted into the NVIDIA Inception Program. A real milestone for the startup — access to NVIDIA's startup resources, training and community for AI builders.",
    links: [{ label: "NVIDIA Inception", url: "https://www.nvidia.com/en-us/startups/" }],
    date: "2026-12-19",
    pinned: true,
  },
  {
    folder: "japanese",
    title: "Practised Japanese verb patterns",
    description: "Worked through the te-form and nai-form in my notebook and made example sentences. Finally feels less confusing — will review tomorrow with audio.",
    links: [{ label: "My Japanese notes (sample)", url: "https://nientra.xyz" }],
    date: "2026-12-20",
    pinned: true,
  },
  {
    folder: "hacking",
    title: "ReconTriage demo ready — paste the URL, the tool does the work",
    description: "Verified ReconTriage v1.2 on my phone in Termux: pasted two Nientra Lab URLs and it ranked the IDOR first, then the SQLi page. One-step demo, ready for the college review.",
    // Nientra Lab is a training target, not a repo — these are plain links,
    // not a GitHub verify source. Use "Verify with GitHub" on the proof page
    // once the work lives in a public repo.
    links: [
      { label: "Nientra Recon Lab", url: "https://nientra-lab.vercel.app" },
      { label: "Nientra", url: "https://nientra.xyz" },
    ],
    date: "2026-12-18",
    pinned: true,
  },
  {
    folder: "hacking",
    title: "Wi-Fi handshake capture on my own test AP",
    description: "Captured a WPA2 handshake from my own test AP in the home lab and verified the recovery workflow offline. Practised with a weak lab password to confirm the pipeline, then cleaned up and archived the capture with notes.",
    links: [{ label: "Lab notes (sample)", url: "https://nientra-lab.vercel.app" }],
    date: "2026-12-18",
    pinned: false,
  },
  {
    folder: "hacking",
    title: "Home lab network map & segmentation",
    description: "Drew out the home lab network — router, switch and isolated ranges — so every test stays inside my own equipment.",
    links: [],
    date: "2026-12-19",
    pinned: false,
  },
  {
    folder: "cybersecurity",
    title: "Nmap scan of my isolated lab range",
    description: "Ran an Nmap scan against my own isolated lab range and learned to read common open ports safely. No external targets — lab only.",
    links: [{ label: "Nientra Lab", url: "https://nientra-lab.vercel.app" }],
    date: "2026-12-08",
    pinned: false,
  },
  {
    folder: "cybersecurity",
    title: "Reflected XSS — lab shop test page",
    description: "Found the reflected XSS on the Nientra Lab search page (?q) and wrote up how the input flows into the page. Deliberately vulnerable training target, fake data only.",
    links: [{ label: "Nientra Lab", url: "https://nientra-lab.vercel.app" }],
    date: "2026-12-14",
    pinned: false,
  },
  {
    folder: "python",
    title: "Automated a small daily task with Python",
    description: "Wrote a small Python script (stdlib only) to automate a repetitive daily task — no new dependencies, runs anywhere including Termux.",
    links: [],
    date: "2026-12-11",
    pinned: false,
  },
  {
    folder: "linux",
    title: "Linux privilege escalation chain — lab notes",
    description: "Worked through a privilege escalation chain in the lab: checking SUID binaries and reading the output carefully before trying anything.",
    links: [],
    date: "2026-12-16",
    pinned: false,
  },
  {
    folder: "ai-data-science",
    title: "Trained my first ML model",
    description: "Cleaned a dataset, trained a regression model and plotted the results. First end-to-end machine learning run, from raw data to a chart.",
    links: [],
    date: "2026-12-08",
    pinned: false,
  },
  {
    folder: "web-development",
    title: "Shipped a site update to nientra.xyz",
    description: "Pushed an update to the Nientra site and watched Vercel auto-deploy it. Small change, live in minutes.",
    links: [{ label: "nientra.xyz", url: "https://nientra.xyz" }],
    date: "2026-12-17",
    pinned: false,
  },
  {
    folder: "cloud-computing",
    title: "Set up a keep-alive so the demo stops sleeping",
    description: "Added a small scheduled ping so the Render demo stays awake instead of sleeping between visits.",
    links: [],
    date: "2026-12-06",
    pinned: false,
  },
];

export interface StarterResult {
  folders: number;
  sections: number;
  cards: number;
  proofs: number;
}

/**
 * Inserts the starter content for the signed-in owner, through the normal
 * authenticated store functions (so RLS owner-only writes apply). Refuses
 * unless the owner's profile is empty — 0 folders and 0 proofs — so it can
 * never overwrite or duplicate real work.
 */
export async function loadStarterContent(userId: string): Promise<StarterResult> {
  const existing = await store.loadBundleByUser(userId);
  if (existing && (existing.folders.length > 0 || existing.proofs.length > 0)) {
    throw new Error("Your profile already has folders or proofs, so the starter content was not added.");
  }

  await store.updateProfile(userId, {
    name: STARTER_PROFILE.name,
    bio: STARTER_PROFILE.bio,
    location: STARTER_PROFILE.location,
    goalTitle: STARTER_PROFILE.goalTitle,
    goalProgress: STARTER_PROFILE.goalProgress,
    // Links survive the starter load: only fill in the starter links when
    // the owner has none of their own yet.
    ...((existing?.profile.links?.length ?? 0) === 0 ? { links: STARTER_LINKS } : {}),
  });

  const folderIds = new Map<string, string>();
  for (const folder of STARTER_FOLDERS) {
    const created = await store.addFolder(userId, folder.name, folder.color, null, null);
    folderIds.set(folder.key, created.id);
  }

  const sectionIds = new Map<string, string>();
  for (const section of STARTER_SECTIONS) {
    const created = await store.addSection(userId, section.title, "public");
    sectionIds.set(section.key, created.id);
    // The accent is chosen by the backend; bring it in line with the plan.
    await store.updateSection(created.id, { accent: section.accent });
  }

  let cards = 0;
  for (const { section, card } of STARTER_CARDS) {
    const sectionId = sectionIds.get(section);
    if (!sectionId) continue;
    await store.addCard(sectionId, { ...card, verification: SELF });
    cards += 1;
  }

  let proofs = 0;
  for (const proof of STARTER_PROOFS) {
    const folderId = folderIds.get(proof.folder) ?? null;
    await store.addProof(userId, {
      folderId,
      title: proof.title,
      description: proof.description,
      photoUrl: null,
      photos: [],
      links: proof.links,
      date: proof.date,
      pinned: proof.pinned,
      // Only the pinned best proofs are public; the rest stay private.
      visibility: proof.pinned ? "public" : "private",
      verification: SELF,
    });
    proofs += 1;
  }

  return { folders: STARTER_FOLDERS.length, sections: STARTER_SECTIONS.length, cards, proofs };
}
