/* The two triage labels a finding may carry, for the Findings list and the finding's detail:
   the scanner's own rating (only when the proven severity is UNKNOWN) and the AI's triage
   opinion. Labels only (lib/data/triage.ts): the severity badge, category, counts and the order
   of the list are unchanged. Plain text, never markup. */
import type { ListedFinding } from "@/components/dashboard/derive";
import { scannerRating } from "@/lib/data/triage";
import { cn } from "@/lib/utils";

type Labelled = Pick<ListedFinding, "severity" | "scannerSeverity" | "aiReview">;

/** "HIGH (scanner, unverified)" next to an UNKNOWN severity ("HIGH (scanner)" when `compact`). */
export function ScannerRating({ finding, compact = false }: { finding: Labelled; compact?: boolean }) {
  const rating = scannerRating(finding.severity, finding.scannerSeverity ?? "");
  if (!rating) return null;
  const text = compact ? `${finding.scannerSeverity} (scanner)` : rating;
  return (
    <span data-scanner-rating title="The scanner's own rating; not verified, not counted" className="font-mono text-[11px] text-muted-foreground">
      {text}
    </span>
  );
}

/** "AI: likely false alarm — does not apply here", or nothing when the AI gave no opinion. */
export function AiReview({ finding, className }: { finding: Labelled; className?: string }) {
  if (!finding.aiReview) return null;
  return (
    <span data-ai-review title="The AI's opinion only: the category, severity and status are unchanged" className={cn("text-info", className)}>
      {finding.aiReview}
    </span>
  );
}
