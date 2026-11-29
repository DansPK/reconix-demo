/* The AI's triage opinion and the scanner's own rating, as short labels (display only).
   A port of the TUI's reconix/models/triage.py: change both, the cases in
   tests/triage-vectors.json check both, so the wording stays identical.

   Both are labels: they never change a finding's category, severity, status, counts, totals or
   sort order. A reason code this web does not know is ignored; the scanner rating shows only when
   the proven severity is UNKNOWN. */

/** One plain-language label per reason code (the Core API's triage reason). */
export const REASON_LABELS: Record<string, string> = {
  REAL: "looks real",
  NOT_REACHABLE: "an outside attacker cannot reach it",
  ALREADY_MITIGATED: "already mitigated",
  NOT_APPLICABLE: "does not apply here",
  TEST_OR_LAB_CODE: "test or lab code",
  NOT_A_SECRET: "not a secret",
  INTENTIONAL: "intentional by design",
  VERSION_ONLY: "matched on a version only",
  NEEDS_HUMAN: "needs a person",
};

export const FALSE_ALARM = "AI: likely false alarm";
export const LIKELY_REAL = "AI: likely real";
export const UNSURE = "AI: unsure";
export const NOT_REVIEWED = "AI: not reviewed";

/** Reasons that mean the AI could not decide: the line says "unsure", with the reason's label. */
const UNSURE_REASONS = ["NEEDS_HUMAN", "VERSION_ONLY"];

const REAL_CATEGORIES = ["CONFIRMED_VULNERABILITY", "POTENTIAL_VULNERABILITY", "SECURITY_MISCONFIGURATION"];
const REAL_VERDICTS = ["CONFIRMED", "LIKELY_TRUE_POSITIVE"];

/** A scanner's own severity word → the severity scale; semgrep's words are its own. */
const SCANNER_LEVELS: Record<string, string> = {
  CRITICAL: "CRITICAL",
  HIGH: "HIGH",
  MEDIUM: "MEDIUM",
  MODERATE: "MEDIUM",
  LOW: "LOW",
  INFO: "NONE", // the severity scale has no INFO: an informational rating is NONE
  INFORMATIONAL: "NONE",
  ERROR: "HIGH",
  WARNING: "MEDIUM",
};
const SEMGREP_LEVELS: Record<string, string> = { ERROR: "HIGH", WARNING: "MEDIUM", INFO: "LOW" };
const SCANNER_ORDER = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "NONE"];

const word = (value: unknown) => (typeof value === "string" ? value.trim().toUpperCase() : "");
const own = (map: Record<string, string>, key: string) => (Object.hasOwn(map, key) ? map[key] : undefined);

/** A known reason code, else null (an unknown or garbage value is ignored). */
export function reasonCode(value: unknown): string | null {
  const code = word(value);
  return own(REASON_LABELS, code) ? code : null;
}

function falseAlarm(reason: string | null): string {
  return reason && reason !== "REAL" ? `${FALSE_ALARM} — ${REASON_LABELS[reason]}` : FALSE_ALARM;
}

/** "AI: unsure — matched on a version only"; with no reason (or REAL), "needs a person". */
function unsure(reason: string | null): string {
  return `${UNSURE} — ${REASON_LABELS[reason && reason !== "REAL" ? reason : "NEEDS_HUMAN"]}`;
}

/** The AI review line of a live finding (web, API or network), or "" when the AI said nothing
    about whether it is real. */
export function liveReview(aiNotes: unknown): string {
  if (!aiNotes || typeof aiNotes !== "object" || Array.isArray(aiNotes)) return "";
  const notes = aiNotes as Record<string, unknown>;
  const reason = reasonCode(notes.reason);
  const suggested = word(notes.suggested_category);
  if (reason && UNSURE_REASONS.includes(reason)) return unsure(reason);
  if (suggested === "FALSE_POSITIVE" || (reason && reason !== "REAL")) return falseAlarm(reason);
  if (reason === "REAL" || REAL_CATEGORIES.includes(suggested)) return LIKELY_REAL;
  if (suggested === "INSUFFICIENT_EVIDENCE") return unsure(null);
  return "";
}

/** The AI review line of a code-scan finding, from its verdict and reason code. An UNVERIFIED
    verdict with a reason is the AI answering "unsure"; with no reason, the AI has not reviewed it. */
export function codeReview(verdict: unknown, reviewReason: unknown): string {
  const reason = reasonCode(reviewReason);
  const v = word(verdict);
  if (reason && UNSURE_REASONS.includes(reason)) return unsure(reason);
  if (v === "LIKELY_FALSE_POSITIVE") return falseAlarm(reason);
  if (REAL_VERDICTS.includes(v)) return LIKELY_REAL;
  return reason ? unsure(reason) : NOT_REVIEWED;
}

function scannerLevel(tool: unknown, label: unknown): string | undefined {
  const w = word(label);
  if (word(tool).includes("SEMGREP") && own(SEMGREP_LEVELS, w)) return SEMGREP_LEVELS[w];
  return own(SCANNER_LEVELS, w);
}

/** The highest severity any scanner gave (on the severity scale), or "" when none did. */
export function scannerSeverity(claims: readonly unknown[] | null | undefined): string {
  const levels = (claims ?? []).flatMap((claim) => {
    if (!claim || typeof claim !== "object" || Array.isArray(claim)) return [];
    const c = claim as Record<string, unknown>;
    const level = scannerLevel(c.source_tool, c.source_severity);
    return level ? [level] : [];
  });
  if (!levels.length) return "";
  return levels.reduce((best, level) => (SCANNER_ORDER.indexOf(level) < SCANNER_ORDER.indexOf(best) ? level : best));
}

/** "HIGH (scanner, unverified)" when the proven severity is UNKNOWN and a scanner rated it. */
export function scannerRating(effectiveSeverity: string, level: string): string {
  return (effectiveSeverity || "").toUpperCase() === "UNKNOWN" && level ? `${level} (scanner, unverified)` : "";
}
