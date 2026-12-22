// Archiv — canonical types.

export type Visibility = "public" | "private";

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
  goalTitle: string;
  goalProgress: number;
  joinedLabel: string;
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

export const ACCENTS: Record<string, string> = {
  sage: "#5d9151",
  gold: "#d99a35",
  blue: "#5b7fb8",
  plum: "#7a5fa8",
  teal: "#3f9d8a",
  rust: "#e07a3f",
};
