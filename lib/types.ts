export interface Profile {
  id: string;
  username: string;
  name: string;
  bio: string;
  location: string;
  avatarUrl: string | null;
  goalTitle: string;
  goalProgress: number;
  joinedLabel: string;
}

export interface Folder {
  id: string;
  name: string;
  color: string;
  order: number;
}

export interface Section {
  id: string;
  title: string;
  order: number;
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
}

export interface ProofLink {
  label: string;
  url: string;
}

export interface Proof {
  id: string;
  folderId: string;
  title: string;
  description: string;
  photoUrl: string | null;
  links: ProofLink[];
  date: string; // yyyy-mm-dd
  pinned: boolean;
  createdAt: string;
}
