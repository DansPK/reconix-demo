"""The AI triage opinion and the scanner's rating: labels only, never a severity or a count."""

from dataclasses import replace

from rich.text import Text

from reconix import store, theme
from reconix.models import triage
from reconix.store import report, report_view, snapshot
from reconix.widgets.findings import finding_preview, for_display, severity_text

from .support import SIZE, run_to, settle


def test_the_labels_follow_the_contract_review():
    assert triage.live_review({"reason": "REAL"}) == "AI: likely real"
    assert triage.live_review({"reason": "VERSION_ONLY"}) == (
        "AI: unsure — matched on a version only")
    assert triage.live_review({"suggested_category": "INSUFFICIENT_EVIDENCE"}) == (
        "AI: unsure — needs a person")
    assert triage.live_review({"reason": "TEST_OR_LAB_CODE"}) == (
        "AI: likely false alarm — test or lab code")
    assert triage.live_review({"reason": "nonsense"}) == ""
    assert triage.code_review("UNVERIFIED", None) == "AI: not reviewed"
    assert triage.code_review("UNVERIFIED", "NOT_A_SECRET") == "AI: unsure — not a secret"
    assert triage.scanner_severity([{"source_tool": "Semgrep", "source_severity": "WARNING"},
                                    {"source_tool": "nmap", "source_severity": "INFO"}]) == "MEDIUM"
    assert triage.scanner_rating("UNKNOWN", "HIGH") == "HIGH (scanner, unverified)"
    assert triage.scanner_rating("CRITICAL", "HIGH") == ""


def test_the_seeded_findings_carry_an_ai_review_and_the_scanners_rating():
    run_to(None)
    sqli = store.get_finding("004")
    assert sqli.ai_review == "AI: likely real"
    assert sqli.scanner_severity == "HIGH" and sqli.severity == "CRITICAL"
    assert sqli.scanner_rating == ""            # proven severity known: the label stays hidden
    assert all(f.ai_review and f.scanner_severity for f in store.list_findings())


def test_the_snapshot_and_report_carry_the_same_field_names():
    run_to(None)
    saved = {f["id"]: f for f in snapshot.snapshot(store.get_assessment())["findings"]}
    assert saved["004"]["ai_review"] == "AI: likely real"
    assert saved["004"]["scanner_severity"] == "HIGH"
    row = next(f for f in report.report_data()["findings"] if f["id"] == "004")
    assert row["scanner_rating"] == ""
    meta = dict(report_view.finding_meta(row))
    assert meta["AI review (label only)"] == "AI: likely real"
    assert "Scanner rating" not in meta


def test_an_unknown_severity_shows_the_scanners_rating_muted():
    run_to(None)
    found = replace(store.get_finding("002"), severity="UNKNOWN", scanner_severity="MEDIUM")
    for compact, plain in ((False, "■ MEDIUM (scanner, unverified)"),
                           (True, "■ MEDIUM (scanner)")):
        shown = severity_text(found, compact=compact)
        assert shown.plain == plain
        styles = {str(span.style) for span in shown.spans}
        assert theme.SEVERITY["MEDIUM"] not in styles and theme.MUTED in styles
    assert found.ai_review in finding_preview(for_display(found)).plain


async def test_the_detail_shows_the_ai_review_as_a_label(app):
    run_to(None)
    async with app.run_test(size=SIZE) as pilot:
        app.open_finding("004")
        await settle(pilot)
        line = app.screen.query_one("#detail-ai-review").render()
        assert "AI: likely real" in str(line) and "(label only)" in str(line)
        assert isinstance(severity_text(store.get_finding("004")), Text)
