import type { ProfileBundle } from "./types";

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportBundleAsJson(bundle: ProfileBundle): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: "Archiv",
    profile: bundle.profile,
    folders: bundle.folders,
    sections: bundle.sections,
    cards: bundle.cards,
    proofs: bundle.proofs,
  };
  downloadBlob(
    JSON.stringify(payload, null, 2),
    `archiv-${bundle.profile.username || "export"}.json`,
    "application/json",
  );
}

export function exportBundleAsMarkdown(bundle: ProfileBundle): void {
  const lines: string[] = [
    `# ${bundle.profile.name || bundle.profile.username} (@${bundle.profile.username})`,
    "",
  ];
  if (bundle.profile.bio) lines.push(bundle.profile.bio, "");
  if (bundle.profile.location) lines.push(`Location: ${bundle.profile.location}`, "");
  lines.push(`Exported from Archiv on ${new Date().toLocaleDateString("en-IN")}`, "");

  for (const folder of bundle.folders) {
    const items = bundle.proofs.filter((p) => p.folderId === folder.id);
    if (items.length === 0) continue;
    lines.push(`## ${folder.name}`, "");
    for (const proof of items) {
      const badge =
        proof.verification.status === "verified"
          ? `Verified (${proof.verification.label ?? "source"})`
          : "Self-attested";
      lines.push(`### ${proof.title} (${proof.date}) — ${badge}`);
      if (proof.description) lines.push("", proof.description);
      if (proof.whatBuilt) lines.push("", `- **What I built:** ${proof.whatBuilt}`);
      if (proof.whatWentWrong) lines.push(`- **What went wrong:** ${proof.whatWentWrong}`);
      if (proof.whatLearned) lines.push(`- **What I learned:** ${proof.whatLearned}`);
      if (proof.skills?.length) lines.push(`- **Skills:** ${proof.skills.join(", ")}`);
      if (proof.verification.sourceUrl) lines.push(`- **Source:** ${proof.verification.sourceUrl}`);
      lines.push("");
    }
  }

  downloadBlob(
    lines.join("\n"),
    `archiv-${bundle.profile.username || "export"}.md`,
    "text/markdown",
  );
}
