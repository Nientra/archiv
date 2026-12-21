import type { Folder, Profile, Proof, Section, SectionCard } from "./types";

/**
 * Seed data — ONLY verified real facts about Subash.
 * No invented achievements, scores, or exam results anywhere.
 * Where a number/date is unknown it is an editable placeholder and is
 * labelled "sample" in a comment or in the value itself.
 */
export const seedProfile: Profile = {
  id: "subash",
  username: "subash",
  name: "Subash",
  bio: "B.Tech AI & Data Science student at VSB College of Engineering Technical Campus, Coimbatore. Founder of Nientra — Work Less. Win More. I learn by building, and I post a little proof of what I learned every day: hacking, Japanese, and building things with AI.",
  location: "Coimbatore, India",
  avatarUrl: null,
  goalTitle: "JLPT N4",
  // Editable sample: Subash picked this goal and this progress value as a
  // starting point. It is NOT an exam score or a result.
  goalProgress: 68,
  // Sample placeholder — edit to the real join date when known.
  joinedLabel: "Joined December 2026",
};

export const seedFolders: Folder[] = [
  { id: "hacking", name: "Hacking", color: "#e07a3f", order: 1 },
  { id: "japanese", name: "Japanese", color: "#5d9151", order: 2 },
  { id: "ai-data-science", name: "AI & Data Science", color: "#5b7fb8", order: 3 },
  { id: "cybersecurity", name: "Cybersecurity", color: "#d99a35", order: 4 },
  { id: "python", name: "Python", color: "#4a7fb5", order: 5 },
  { id: "linux", name: "Linux", color: "#7a5fa8", order: 6 },
  { id: "web-development", name: "Web Development", color: "#3f9d8a", order: 7 },
  { id: "cloud-computing", name: "Cloud Computing", color: "#6b8fc7", order: 8 },
];

export const seedSections: Section[] = [
  { id: "skills", title: "Skills", order: 1 },
  { id: "projects", title: "Projects", order: 2 },
  { id: "achievements", title: "Achievements", order: 3 },
  { id: "learnings", title: "Learnings", order: 4 },
];

export const seedSectionCards: SectionCard[] = [
  // Skills — the nine domains Subash works across
  { id: "skill-cybersecurity", sectionId: "skills", title: "Cybersecurity", description: "Breaking and securing systems in a safe home lab — web, network and app security.", linkLabel: "Nientra — Flow", linkUrl: "https://nientra.xyz", dateLabel: "Ongoing", order: 1 },
  { id: "skill-app-dev", sectionId: "skills", title: "App development", description: "Building real Android apps people can install and use, like TrackMe.", linkLabel: "TrackMe on GitHub", linkUrl: "https://github.com/Nientra/Trackme", dateLabel: "Ongoing", order: 2 },
  { id: "skill-game-dev", sectionId: "skills", title: "Game development", description: "Building playable games — most recently Chaos Protocol, an asymmetric co-op 3D puzzle game.", linkLabel: "Chaos Protocol", linkUrl: "https://github.com/SujanS-B-Tech/chaos_protocol_game", dateLabel: "Ongoing", order: 3 },
  { id: "skill-blockchain", sectionId: "skills", title: "Blockchain / Web3", description: "Learning how decentralised apps and on-chain systems work.", linkLabel: "", linkUrl: "", dateLabel: "Learning", order: 4 },
  { id: "skill-devops", sectionId: "skills", title: "DevOps", description: "Shipping and keeping apps running — deploys, keep-alives and automation.", linkLabel: "", linkUrl: "", dateLabel: "Learning", order: 5 },
  { id: "skill-fullstack", sectionId: "skills", title: "Full stack development", description: "React front-ends, APIs and MySQL back-ends — end to end.", linkLabel: "Nientra", linkUrl: "https://nientra.xyz", dateLabel: "Ongoing", order: 6 },
  { id: "skill-cloud", sectionId: "skills", title: "Cloud computing", description: "Deploying on Vercel and Render, and learning cloud fundamentals.", linkLabel: "", linkUrl: "", dateLabel: "Learning", order: 7 },
  { id: "skill-ai-agents", sectionId: "skills", title: "AI engineering & agents", description: "Building AI tools and agents — mock-interview coaching, offline tooling, and Nientra's Nova products.", linkLabel: "Nientra — Nova", linkUrl: "https://nientra.xyz", dateLabel: "Ongoing", order: 8 },
  { id: "skill-reverse-eng", sectionId: "skills", title: "Reverse engineering", description: "Static analysis of Android apps and understanding how software really works.", linkLabel: "", linkUrl: "", dateLabel: "Learning", order: 9 },
  // Projects — real, shipped work
  { id: "proj-trackme", sectionId: "projects", title: "TrackMe", description: "Live free Android app — track what matters, on your phone.", linkLabel: "TrackMe releases", linkUrl: "https://github.com/Nientra/Trackme/releases", dateLabel: "Live now", order: 1 },
  { id: "proj-mockmentor", sectionId: "projects", title: "MockMentor", description: "AI mock-interview coach — practise interviews with an AI interviewer.", linkLabel: "Nientra", linkUrl: "https://nientra.xyz", dateLabel: "2026", order: 2 },
  { id: "proj-dsa-quest", sectionId: "projects", title: "DSA Quest", description: "Duolingo-style DSA learning app — practise data structures and algorithms a little every day.", linkLabel: "Nientra", linkUrl: "https://nientra.xyz", dateLabel: "2026", order: 3 },
  { id: "proj-recontriage", sectionId: "projects", title: "ReconTriage", description: "Offline bug-bounty toolkit (Python stdlib only, Termux-ready) — ranks URLs by bug class, audits headers, and drafts reports with a computed CVSS score. Sends zero requests to any target.", linkLabel: "Nientra Lab (training target)", linkUrl: "https://nientra-lab.vercel.app", dateLabel: "Dec 2026", order: 4 },
  { id: "proj-nientra", sectionId: "projects", title: "Nientra", description: "His startup — Work Less. Win More. Nova (own products), Flow (technology services) and Studio (creative services).", linkLabel: "nientra.xyz", linkUrl: "https://nientra.xyz", dateLabel: "Founded Oct 2026", order: 5 },
  // Achievements — verified only
  { id: "ach-nvidia", sectionId: "achievements", title: "Nientra accepted into the NVIDIA Inception Program", description: "Nientra was accepted into NVIDIA Inception, the program for AI startups.", linkLabel: "NVIDIA Inception", linkUrl: "https://www.nvidia.com/en-us/startups/", dateLabel: "Dec 2026", order: 1 },
  // Learnings — what he studies daily
  { id: "learn-japanese", sectionId: "learnings", title: "Japanese, every day", description: "Daily Japanese practice — working towards JLPT N4.", linkLabel: "", linkUrl: "", dateLabel: "Daily", order: 1 },
  { id: "learn-hacking", sectionId: "learnings", title: "Hacking, every day", description: "Daily hands-on hacking practice in a safe home lab.", linkLabel: "Nientra Lab", linkUrl: "https://nientra-lab.vercel.app", dateLabel: "Daily", order: 2 },
  { id: "learn-ai-ds", sectionId: "learnings", title: "AI & Data Science degree", description: "B.Tech AI & Data Science at VSB College of Engineering Technical Campus, Coimbatore.", linkLabel: "", linkUrl: "", dateLabel: "Ongoing", order: 3 },
];

export const seedProofs: Proof[] = [
  {
    id: "proof-nvidia-inception",
    folderId: "ai-data-science",
    title: "Nientra accepted into NVIDIA Inception",
    description: "Nientra was accepted into the NVIDIA Inception Program. A real milestone for the startup — access to NVIDIA's startup resources, training and community for AI builders.",
    photoUrl: null,
    links: [{ label: "NVIDIA Inception", url: "https://www.nvidia.com/en-us/startups/" }],
    date: "2026-12-19",
    pinned: true,
    createdAt: "2026-12-19T10:00:00.000Z",
  },
  {
    id: "proof-japanese-verbs",
    folderId: "japanese",
    title: "Practised Japanese verb patterns",
    description: "Worked through the te-form and nai-form in my notebook and made example sentences. Finally feels less confusing — will review tomorrow with audio.",
    photoUrl: null,
    links: [{ label: "My Japanese notes (sample)", url: "https://nientra.xyz" }],
    date: "2026-12-20",
    pinned: true,
    createdAt: "2026-12-20T21:42:00.000Z",
  },
  {
    id: "proof-recontriage-demo",
    folderId: "hacking",
    title: "ReconTriage demo ready — paste the URL, the tool does the work",
    description: "Verified ReconTriage v1.2 on my phone in Termux: pasted two Nientra Lab URLs and it ranked the IDOR first, then the SQLi page. One-step demo, ready for the college review.",
    photoUrl: null,
    links: [
      { label: "Nientra Recon Lab", url: "https://nientra-lab.vercel.app" },
      { label: "Nientra", url: "https://nientra.xyz" },
    ],
    date: "2026-12-18",
    pinned: true,
    createdAt: "2026-12-18T22:30:00.000Z",
  },
  {
    id: "proof-wifi-handshake",
    folderId: "hacking",
    title: "Wi-Fi handshake capture on my own test AP",
    description: "Captured a WPA2 handshake from my own test AP in the home lab and verified the recovery workflow offline. Practised with a weak lab password to confirm the pipeline, then cleaned up and archived the capture with notes.",
    photoUrl: null,
    links: [{ label: "Lab notes (sample)", url: "https://nientra-lab.vercel.app" }],
    date: "2026-12-18",
    pinned: false,
    createdAt: "2026-12-18T18:00:00.000Z",
  },
  {
    id: "proof-home-lab-map",
    folderId: "hacking",
    title: "Home lab network map & segmentation",
    description: "Drew out the home lab network — router, switch and isolated ranges — so every test stays inside my own equipment.",
    photoUrl: null,
    links: [],
    date: "2026-12-19",
    pinned: false,
    createdAt: "2026-12-19T12:00:00.000Z",
  },
  {
    id: "proof-nmap-scan",
    folderId: "cybersecurity",
    title: "Nmap scan of my isolated lab range",
    description: "Ran an Nmap scan against my own isolated lab range and learned to read common open ports safely. No external targets — lab only.",
    photoUrl: null,
    links: [{ label: "Nientra Lab", url: "https://nientra-lab.vercel.app" }],
    date: "2026-12-08",
    pinned: false,
    createdAt: "2026-12-08T15:00:00.000Z",
  },
  {
    id: "proof-xss-lab",
    folderId: "cybersecurity",
    title: "Reflected XSS — lab shop test page",
    description: "Found the reflected XSS on the Nientra Lab search page (?q) and wrote up how the input flows into the page. Deliberately vulnerable training target, fake data only.",
    photoUrl: null,
    links: [{ label: "Nientra Lab", url: "https://nientra-lab.vercel.app" }],
    date: "2026-12-14",
    pinned: false,
    createdAt: "2026-12-14T16:00:00.000Z",
  },
  {
    id: "proof-python-automation",
    folderId: "python",
    title: "Automated a small daily task with Python",
    description: "Wrote a small Python script (stdlib only) to automate a repetitive daily task — no new dependencies, runs anywhere including Termux.",
    photoUrl: null,
    links: [],
    date: "2026-12-11",
    pinned: false,
    createdAt: "2026-12-11T11:00:00.000Z",
  },
  {
    id: "proof-linux-perms",
    folderId: "linux",
    title: "Linux privilege escalation chain — lab notes",
    description: "Worked through a privilege escalation chain in the lab: checking SUID binaries and reading the output carefully before trying anything.",
    photoUrl: null,
    links: [],
    date: "2026-12-16",
    pinned: false,
    createdAt: "2026-12-16T17:00:00.000Z",
  },
  {
    id: "proof-ml-first-model",
    folderId: "ai-data-science",
    title: "Trained my first ML model",
    description: "Cleaned a dataset, trained a regression model and plotted the results. First end-to-end machine learning run, from raw data to a chart.",
    photoUrl: null,
    links: [],
    date: "2026-12-08",
    pinned: false,
    createdAt: "2026-12-08T13:00:00.000Z",
  },
  {
    id: "proof-web-deploy",
    folderId: "web-development",
    title: "Shipped a site update to nientra.xyz",
    description: "Pushed an update to the Nientra site and watched Vercel auto-deploy it. Small change, live in minutes.",
    photoUrl: null,
    links: [{ label: "nientra.xyz", url: "https://nientra.xyz" }],
    date: "2026-12-17",
    pinned: false,
    createdAt: "2026-12-17T19:00:00.000Z",
  },
  {
    id: "proof-cloud-keepalive",
    folderId: "cloud-computing",
    title: "Set up a keep-alive so the demo stops sleeping",
    description: "Added a small scheduled ping so the Render demo stays awake instead of sleeping between visits.",
    photoUrl: null,
    links: [],
    date: "2026-12-06",
    pinned: false,
    createdAt: "2026-12-06T09:00:00.000Z",
  },
];
