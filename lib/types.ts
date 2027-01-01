// Archiv — canonical types.

export type Visibility = "public" | "link" | "private";

export type Provider = "github" | "leetcode" | "certificate";

/** How a proof was established. `self` means only the owner attests it. */
export interface Verification {
  status: "verified" | "self";
  provider?: Provider;
  /** Human label of the source, e.g. "GitHub", "LeetCode", "NVIDIA". */
  label?: string;
  /** Opened when a visitor taps the badge. */
  sourceUrl?: string;
  /** The fetched fact, one short line, e.g. "12 commits · last 4f9c1ab". */
  fact?: string;
  checkedAt?: string;
}

export type ThemeName = "warm" | "slate" | "moss" | "ink";
export type BackgroundName = "paper" | "plain" | "dots" | "lines" | "sunrise" | "custom";

/** How strongly a custom background photo shows through the page. */
export type BackgroundStrength = "faint" | "balanced" | "bold";

export const BACKGROUND_STRENGTHS: BackgroundStrength[] = ["faint", "balanced", "bold"];

export const BACKGROUND_STRENGTH_LABELS: Record<BackgroundStrength, string> = {
  faint: "Faint",
  balanced: "Balanced",
  bold: "Bold",
};

export function normalizeBackgroundStrength(v: unknown): BackgroundStrength {
  return v === "faint" || v === "bold" ? v : "balanced";
}

export type ProfileLinkKind = "cv" | "website" | "linkedin" | "github" | "x" | "instagram" | "youtube" | "other";

export interface ProfileLink {
  id: string;
  label: string;
  url: string;
  kind: ProfileLinkKind;
}

export const PROFILE_LINK_KINDS: ProfileLinkKind[] = [
  "cv",
  "website",
  "linkedin",
  "github",
  "x",
  "instagram",
  "youtube",
  "other",
];

export const PROFILE_LINK_KIND_LABELS: Record<ProfileLinkKind, string> = {
  cv: "CV",
  website: "Website",
  linkedin: "LinkedIn",
  github: "GitHub",
  x: "X",
  instagram: "Instagram",
  youtube: "YouTube",
  other: "Link",
};

/** Normalise a bare domain the user typed into a full https URL. */
export function normalizeLinkUrl(raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) return value;
  return `https://${value}`;
}

function isProfileLinkKind(v: unknown): v is ProfileLinkKind {
  return typeof v === "string" && (PROFILE_LINK_KINDS as string[]).includes(v);
}

/** Sanitize whatever came out of the database into clean ProfileLinks. */
export function normalizeProfileLinks(raw: unknown): ProfileLink[] {
  if (!Array.isArray(raw)) return [];
  const out: ProfileLink[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const label = typeof row.label === "string" ? row.label.trim() : "";
    const url = typeof row.url === "string" ? normalizeLinkUrl(row.url) : "";
    if (!label || !url) continue;
    try {
      new URL(url);
    } catch {
      continue;
    }
    out.push({
      id: typeof row.id === "string" && row.id ? row.id : `link-${out.length}`,
      label: label.slice(0, 40),
      url: url.slice(0, 300),
      kind: isProfileLinkKind(row.kind) ? row.kind : "other",
    });
  }
  return out;
}

export interface Endorsement {
  id: string;
  authorName: string;
  role: string;
  note: string;
  createdAt: string;
}

export interface BeforeAfter {
  beforeLabel: string;
  beforeText: string;
  afterLabel: string;
  afterText: string;
}

export interface ShareLink {
  id: string;
  slug: string;
  label: string;
  company: string;
  notice: string;
  proofIds: string[];
  views: number;
  createdAt: string;
}

export interface Profile {
  id: string;
  username: string;
  name: string;
  bio: string;
  location: string;
  avatarUrl: string | null;
  bannerUrl: string | null;
  theme: ThemeName;
  themeMode: "light" | "dark";
  background: BackgroundName;
  backgroundUrl: string | null;
  /** How much of the background photo survives the wash. */
  backgroundStrength: BackgroundStrength;
  goalTitle: string;
  goalProgress: number;
  joinedLabel: string;
  /** Public links under the photo: CV, websites, LinkedIn, … */
  links: ProfileLink[];
  weeklyGoal?: number;
  isSearchable?: boolean;
  customDomain?: string | null;
  githubUsername?: string | null;
}

export interface Folder {
  id: string;
  /** The section this folder belongs to, at any nesting depth. null = Skills row. */
  sectionId: string | null;
  /** The folder this one sits inside. null = directly in its section. */
  parentId: string | null;
  name: string;
  color: string;
  order: number;
  visibility?: Visibility;
}

export interface Section {
  id: string;
  title: string;
  order: number;
  accent: string;
  /** Private by default: a new section is the owner's until they open it. */
  visibility: Visibility;
}

export interface SectionCard {
  id: string;
  sectionId: string;
  title: string;
  description: string;
  linkLabel: string;
  linkUrl: string;
  dateLabel: string;
  order: number;
  verification: Verification;
}

export interface ProofLink {
  label: string;
  url: string;
}

export interface Proof {
  id: string;
  /** The folder it sits in, if any. */
  folderId: string | null;
  /** The section it sits in directly, when it is not inside a folder. */
  sectionId: string | null;
  title: string;
  description: string;
  photoUrl: string | null;
  /** Every photo on the post, in order. The first one is also photoUrl. */
  photos: string[];
  links: ProofLink[];
  date: string; // yyyy-mm-dd
  pinned: boolean;
  visibility: Visibility;
  verification: Verification;
  createdAt: string;
  /** Skill tags used for /skills cross-filtering & job matching. */
  skills?: string[];
  /** Three short reflection prompts that show thinking beyond certificates. */
  whatBuilt?: string;
  whatWentWrong?: string;
  whatLearned?: string;
  /** Optional 60s demo video or voice note URL. */
  mediaUrl?: string | null;
  mediaKind?: "video" | "audio" | null;
  /** Optional before/after progress snapshot. */
  beforeAfter?: BeforeAfter | null;
  /** Ask peers for feedback on this proof. */
  reviewRequested?: boolean;
  /** Mentor or teammate endorsements (always labelled separately from Verified). */
  endorsements?: Endorsement[];
}

export interface ProfileBundle {
  profile: Profile;
  /** Likes and saves per post id, readable for every post in this bundle. */
  reactions: Record<string, ReactionCounts>;
  folders: Folder[];
  sections: Section[];
  cards: SectionCard[];
  proofs: Proof[];
}

export interface ReactionCounts {
  likes: number;
  saves: number;
}

export const SELF_VERIFICATION: Verification = { status: "self" };

/** A public profile as the explore page sees it — no private fields. */
export interface PublicPerson {
  id: string;
  username: string;
  name: string;
  bio: string;
  location: string;
  avatarUrl: string | null;
  proofs: number;
  verified: number;
}

/** A public proof as the explore page sees it. */
export interface ExploreProof {
  id: string;
  title: string;
  description: string;
  photoUrl: string | null;
  date: string;
  verified: boolean;
  ownerName: string;
  ownerUsername: string;
}

export const ACCENTS: Record<string, string> = {
  sage: "#5d9151",
  gold: "#d99a35",
  blue: "#5b7fb8",
  plum: "#7a5fa8",
  teal: "#3f9d8a",
  rust: "#e07a3f",
};

/** A folder or section that turned up in search. Folders are private by
    default, so this is usually empty unless someone has shared one. */
export interface SearchHit {
  id: string;
  name: string;
  username: string;
  ownerName: string;
}
