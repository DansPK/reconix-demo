/* The AI's triage opinion and the scanner's own rating, shown as labels (lib/data/triage.ts, a
   port of the TUI's reconix/models/triage.py: both suites check triage-vectors.json, so the
   wording stays identical). Labels only: severity, category, counts, totals and order never move. */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { FindingDetail } from "@/components/dashboard/finding-detail";
import { FindingsList } from "@/components/dashboard/findings-list";
import { sortFindings } from "@/components/dashboard/filters";
import { apiFindingRow } from "@/lib/api/adapt";
import type { ApiFinding } from "@/lib/api/findings";
import { findingView } from "@/lib/data/adapt";
import type { Assessment, Finding } from "@/lib/data/schema";
import { codeReview, liveReview, REASON_LABELS, scannerRating, scannerSeverity } from "@/lib/data/triage";
import { reportCounts } from "@/lib/report/counts";
import { renderReportDocx } from "@/lib/report/docx/report";
import { renderReportHtml } from "@/lib/report/html";

import { findings as apiFindings } from "./fakes/core-api";
import { sampleAssessments } from "./fixtures";
import vectors from "./triage-vectors.json";
import { unzip } from "./unzip";

describe("the shared triage wording (triage-vectors.json)", () => {
  it("has the same reason labels as the TUI", () => {
    expect(REASON_LABELS).toEqual(vectors.reasons);
  });
  it.each(vectors.live as [unknown, string][])("live %j → %s", (notes, line) => {
    expect(liveReview(notes)).toBe(line);
  });
  it.each(vectors.code as [unknown, unknown, string][])("code %s / %s → %s", (verdict, reason, line) => {
    expect(codeReview(verdict, reason)).toBe(line);
  });
  it.each(vectors.scanner as [unknown[], string][])("scanner %j → %s", (claims, level) => {
    expect(scannerSeverity(claims)).toBe(level);
  });
  it.each(vectors.rating as [string, string, string][])("rating %s / %s → %s", (severity, level, label) => {
    expect(scannerRating(severity, level)).toBe(label);
  });
});

const base = apiFindings[0] as unknown as ApiFinding;
const unknown: ApiFinding = {
  ...base,
  finding_id: "11111111-1111-4111-8111-111111111111",
  code: "F-900",
  title: "Scanner said high",
  severity_status: "UNKNOWN",
  finding_category: null,
  ai_notes: { explanation: "", impact: "", remediation: "", uncertainty: "", evidence_summary: "", evidence_refs: [], suggested_category: "FALSE_POSITIVE", reason: "NOT_APPLICABLE" },
  source_claims: [{ source_tool: "SEMGREP", source_severity: "ERROR" }],
};

describe("the Findings view rows", () => {
  it("carry the labels without changing the severity, category or status", () => {
    const row = apiFindingRow(unknown);
    expect(row.aiReview).toBe("AI: likely false alarm — does not apply here");
    expect(row.scannerSeverity).toBe("HIGH");
    expect(row.severity).toBe("UNKNOWN");
    expect(row.findingCategory).toBe("INSUFFICIENT_EVIDENCE");
    expect(row.status).toBe("open");
  });

  it("read the fake API's shape (reason null) and a reason it sends", () => {
    expect(apiFindingRow(base).aiReview).toBe("");
    const flagged = { ...base, ai_notes: { ...base.ai_notes!, reason: "VERSION_ONLY" } } as ApiFinding;
    expect(apiFindingRow(flagged).aiReview).toBe("AI: unsure — matched on a version only");
  });

  it("read an old answer with none of the new fields", () => {
    const old: ApiFinding = { ...unknown, ai_notes: undefined, source_claims: undefined };
    const row = apiFindingRow(old);
    expect(row.aiReview).toBe("");
    expect(row.scannerSeverity).toBe("");
  });

  it("keep sorting on the proven severity (the scanner's HIGH sorts as UNKNOWN)", () => {
    const high = apiFindingRow({ ...base, code: "F-1", severity_status: "LOW", finding_category: null });
    const rows = sortFindings([apiFindingRow(unknown), high]);
    expect(rows.map((r) => r.id)).toEqual(["F-1", "F-900"]);
  });

  it("show both labels in the list and the detail", () => {
    const row = apiFindingRow(unknown);
    const list = renderToStaticMarkup(
      createElement(FindingsList, { rows: [row], currentKey: null, paging: { page: 1, pages: 1, total: 1, from: 0, to: 1 } as never, onOpen: () => {}, onPage: () => {} }),
    );
    expect(list).toContain("HIGH (scanner)");
    expect(list).toContain("AI: likely false alarm — does not apply here");
    const detail = renderToStaticMarkup(
      createElement(FindingDetail, { finding: row, position: { index: 0, total: 1 }, prev: null, next: null, onSelect: () => {} }),
    );
    expect(detail).toContain("HIGH (scanner, unverified)");
    expect(detail).toContain("data-ai-review");
  });

  it("show no label when the AI gave no opinion and the severity is proven", () => {
    const row = apiFindingRow({ ...base, ai_notes: undefined, source_claims: [{ source_tool: "TRIVY", source_severity: "HIGH" }] });
    const detail = renderToStaticMarkup(
      createElement(FindingDetail, { finding: row, position: { index: 0, total: 1 }, prev: null, next: null, onSelect: () => {} }),
    );
    expect(detail).not.toContain("data-ai-review");
    expect(detail).not.toContain("(scanner");
  });
});

describe("the reports", () => {
  const sample = sampleAssessments().find((a) => a.findings.length > 0 && a.scope)!;
  const labelled: Finding = {
    ...sample.findings[0],
    id: "F-900",
    title: "Scanner said high",
    severity: "UNKNOWN",
    severity_override: "",
    effective_severity: "",
    finding_category: "POTENTIAL_VULNERABILITY",
    validated_severity_status: "UNKNOWN",
    ai_review: "AI: likely false alarm — does not apply here",
    scanner_severity: "HIGH",
  };
  const plain: Finding = { ...labelled, ai_review: undefined, scanner_severity: undefined };
  const NOW = new Date("2026-10-05T12:00:00Z");
  const withF = (f: Finding): Assessment => ({ ...sample, findings: [f] });

  it("show the labels in HTML and DOCX", () => {
    const html = renderReportHtml(withF(labelled), NOW);
    expect(html).toContain("<dt>Scanner rating</dt><dd>HIGH (scanner, unverified)</dd>");
    expect(html).toContain("AI: likely false alarm — does not apply here");
    const docx = unzip(renderReportDocx(withF(labelled), NOW)).get("word/document.xml") ?? "";
    expect(docx).toContain("HIGH (scanner, unverified)");
    expect(docx).toContain("AI review (label only)");
  });

  it("keep every total the same", () => {
    expect(reportCounts([labelled])).toEqual(reportCounts([plain]));
    expect(reportCounts([labelled]).severity_counts.HIGH).toBe(0);
  });

  it("carry them through the saved-run view", () => {
    const view = findingView(labelled);
    expect(view.aiReview).toBe("AI: likely false alarm — does not apply here");
    expect(view.scannerSeverity).toBe("HIGH");
    expect(view.severity).toBe("UNKNOWN");
  });
});
