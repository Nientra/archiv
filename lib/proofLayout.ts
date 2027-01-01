export type ProofLayout = "standard" | "gallery" | "minimal";

export const PROOF_LAYOUTS: { id: ProofLayout; label: string; hint: string }[] = [
  { id: "standard", label: "Standard", hint: "Split media + details" },
  { id: "gallery", label: "Gallery", hint: "Wide showcase top" },
  { id: "minimal", label: "Minimal", hint: "Clean reading view" },
];

const KEY = "archivv-proof-layout-v1-";

export function loadProofLayout(proofId: string): ProofLayout {
  if (typeof window === "undefined" || !proofId) return "standard";
  try {
    const v = window.localStorage.getItem(`${KEY}${proofId}`);
    if (v === "gallery" || v === "minimal" || v === "standard") return v;
  } catch {
    /* ignore */
  }
  return "standard";
}

export function saveProofLayout(proofId: string, layout: ProofLayout): void {
  if (typeof window === "undefined" || !proofId) return;
  try {
    window.localStorage.setItem(`${KEY}${proofId}`, layout);
  } catch {
    /* ignore */
  }
}
