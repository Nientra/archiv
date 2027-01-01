import type { Folder, Proof } from "./types";

const KNOWN_SKILLS = [
  "react", "next.js", "nextjs", "typescript", "javascript", "node", "node.js",
  "python", "java", "c++", "go", "rust", "sql", "postgres", "postgresql",
  "supabase", "firebase", "mongodb", "redis", "docker", "kubernetes", "aws",
  "gcp", "azure", "linux", "git", "github", "graphql", "rest", "api", "tailwind",
  "css", "html", "figma", "ml", "machine learning", "ai", "pytorch", "tensorflow",
  "pandas", "dsa", "algorithms", "security", "cybersecurity", "testing", "jest",
  "playwright", "swift", "kotlin", "flutter", "react native", "japanese", "jlpt",
  "data science", "analytics", "ci/cd", "vercel",
];

export interface JobMatchResult {
  extractedSkills: string[];
  matchedSkills: string[];
  missingSkills: string[];
  recommendedProofs: { proof: Proof; score: number; reasons: string[] }[];
  matchPercent: number;
}

function haystackFor(proof: Proof, folders: Folder[]): string {
  const folderName = folders.find((f) => f.id === proof.folderId)?.name ?? "";
  return [
    proof.title,
    proof.description,
    folderName,
    ...(proof.skills ?? []),
    proof.whatBuilt ?? "",
    proof.whatLearned ?? "",
    proof.verification.label ?? "",
    proof.verification.fact ?? "",
  ]
    .join(" ")
    .toLowerCase();
}

export function extractSkills(text: string): string[] {
  const lower = text.toLowerCase();
  const found = new Set<string>();
  for (const skill of KNOWN_SKILLS) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
    if (re.test(lower)) {
      found.add(skill === "nextjs" ? "next.js" : skill === "node" ? "node.js" : skill);
    }
  }
  return Array.from(found);
}

export function matchJobDescription(
  jobDescription: string,
  proofs: Proof[],
  folders: Folder[],
): JobMatchResult {
  const extractedSkills = extractSkills(jobDescription);
  const words = new Set(
    jobDescription
      .toLowerCase()
      .split(/[^a-z0-9+#.]+/)
      .filter((w) => w.length >= 4),
  );

  const matchedSet = new Set<string>();
  const scored: { proof: Proof; score: number; reasons: string[] }[] = [];

  for (const proof of proofs) {
    const hay = haystackFor(proof, folders);
    const reasons: string[] = [];
    let score = 0;

    for (const skill of extractedSkills) {
      if (hay.includes(skill)) {
        score += 3;
        matchedSet.add(skill);
        reasons.push(skill);
      }
    }

    if (proof.verification.status === "verified") {
      score += 1;
    }

    // Light bonus for overlapping domain words
    let wordHits = 0;
    for (const w of words) {
      if (hay.includes(w)) {
        wordHits += 1;
        if (wordHits >= 3) break;
      }
    }
    score += wordHits * 0.5;

    if (score > 1 || (extractedSkills.length === 0 && wordHits > 0)) {
      scored.push({ proof, score, reasons: reasons.slice(0, 5) });
    }
  }

  scored.sort((a, b) => b.score - a.score);

  const matchedSkills = extractedSkills.filter((s) => matchedSet.has(s));
  const missingSkills = extractedSkills.filter((s) => !matchedSet.has(s));
  const matchPercent =
    extractedSkills.length > 0
      ? Math.round((matchedSkills.length / extractedSkills.length) * 100)
      : scored.length > 0
        ? 50
        : 0;

  return {
    extractedSkills,
    matchedSkills,
    missingSkills,
    recommendedProofs: scored.slice(0, 8),
    matchPercent,
  };
}
