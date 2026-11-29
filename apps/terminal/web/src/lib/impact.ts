/** A finding's Impact: its own text, else the AI's (not verified), else "". */
export function impactView(impact: string | null | undefined, notes: Record<string, unknown> | null | undefined): { text: string; fromAi: boolean } {
  if (impact?.trim()) return { text: impact, fromAi: false };
  const ai = typeof notes?.impact === "string" ? notes.impact.trim() : "";
  return { text: ai, fromAi: ai !== "" };
}
