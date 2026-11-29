"""The AI's triage opinion and the scanner's own rating, as short labels (display only).

Both are labels: they never change a finding's category, severity, status, counts, totals or
sort order. The web has a port of this file (web/src/lib/data/triage.ts); both test suites
check the same cases in web/tests/triage-vectors.json, so the wording stays identical.

- The AI review line comes from the AI's notes on a live finding (`ai_notes.reason` and
  `ai_notes.suggested_category`) or, for a code-scan finding, from its `verdict` and
  `review_reason`. A reason code this app does not know is ignored.
- The scanner rating is shown only when the proven severity is UNKNOWN: the highest label a
  scanner gave, mapped to the severity scale, marked "(scanner, unverified)".
"""

from typing import Any, Iterable, Optional

# One plain-language label per reason code (the API's triage reason).
REASON_LABELS = {
    "REAL": "looks real",
    "NOT_REACHABLE": "an outside attacker cannot reach it",
    "ALREADY_MITIGATED": "already mitigated",
    "NOT_APPLICABLE": "does not apply here",
    "TEST_OR_LAB_CODE": "test or lab code",
    "NOT_A_SECRET": "not a secret",
    "INTENTIONAL": "intentional by design",
    "VERSION_ONLY": "matched on a version only",
    "NEEDS_HUMAN": "needs a person",
}

FALSE_ALARM = "AI: likely false alarm"
LIKELY_REAL = "AI: likely real"
UNSURE = "AI: unsure"
NOT_REVIEWED = "AI: not reviewed"

# Reasons that mean the AI could not decide: the line says "unsure", with the reason's label.
UNSURE_REASONS = ("NEEDS_HUMAN", "VERSION_ONLY")

# The AI's suggested category, when it gave no reason code (older API answers).
REAL_CATEGORIES = (
    "CONFIRMED_VULNERABILITY",
    "POTENTIAL_VULNERABILITY",
    "SECURITY_MISCONFIGURATION",
)
REAL_VERDICTS = ("CONFIRMED", "LIKELY_TRUE_POSITIVE")

# A scanner's own severity word -> the severity scale. semgrep's words are its own.
SCANNER_LEVELS = {
    "CRITICAL": "CRITICAL",
    "HIGH": "HIGH",
    "MEDIUM": "MEDIUM",
    "MODERATE": "MEDIUM",
    "LOW": "LOW",
    "INFO": "NONE",  # the severity scale has no INFO: an informational rating is NONE
    "INFORMATIONAL": "NONE",
    "ERROR": "HIGH",
    "WARNING": "MEDIUM",
}
SEMGREP_LEVELS = {"ERROR": "HIGH", "WARNING": "MEDIUM", "INFO": "LOW"}
SCANNER_ORDER = ("CRITICAL", "HIGH", "MEDIUM", "LOW", "NONE")


def _word(value: Any) -> str:
    return value.strip().upper() if isinstance(value, str) else ""


def reason_code(value: Any) -> Optional[str]:
    """A known reason code, else None (an unknown or garbage value is ignored)."""
    code = _word(value)
    return code if code in REASON_LABELS else None


def _false_alarm(reason: Optional[str]) -> str:
    if reason and reason != "REAL":
        return f"{FALSE_ALARM} — {REASON_LABELS[reason]}"
    return FALSE_ALARM


def _unsure(reason: Optional[str]) -> str:
    """"AI: unsure — matched on a version only"; with no reason (or REAL), "needs a person"."""
    label = REASON_LABELS[reason if reason and reason != "REAL" else "NEEDS_HUMAN"]
    return f"{UNSURE} — {label}"


def live_review(ai_notes: Any) -> str:
    """The AI review line of a live finding (web, API or network), or "" when the AI said
    nothing about whether it is real."""
    if not isinstance(ai_notes, dict):
        return ""
    reason = reason_code(ai_notes.get("reason"))
    suggested = _word(ai_notes.get("suggested_category"))
    if reason in UNSURE_REASONS:
        return _unsure(reason)
    if suggested == "FALSE_POSITIVE" or (reason and reason != "REAL"):
        return _false_alarm(reason)
    if reason == "REAL" or suggested in REAL_CATEGORIES:
        return LIKELY_REAL
    if suggested == "INSUFFICIENT_EVIDENCE":
        return _unsure(None)
    return ""


def code_review(verdict: Any, review_reason: Any) -> str:
    """The AI review line of a code-scan finding, from its verdict and reason code. An
    UNVERIFIED verdict with a reason is the AI answering "unsure"; with no reason, the AI has
    not reviewed it."""
    reason = reason_code(review_reason)
    word = _word(verdict)
    if reason in UNSURE_REASONS:
        return _unsure(reason)
    if word == "LIKELY_FALSE_POSITIVE":
        return _false_alarm(reason)
    if word in REAL_VERDICTS:
        return LIKELY_REAL
    return _unsure(reason) if reason else NOT_REVIEWED


def _scanner_level(tool: Any, label: Any) -> Optional[str]:
    word = _word(label)
    if "SEMGREP" in _word(tool) and word in SEMGREP_LEVELS:
        return SEMGREP_LEVELS[word]
    return SCANNER_LEVELS.get(word)


def scanner_severity(claims: Iterable[Any]) -> str:
    """The highest severity any scanner gave (on the severity scale), or "" when none did."""
    levels = [
        _scanner_level(claim.get("source_tool"), claim.get("source_severity"))
        for claim in claims or []
        if isinstance(claim, dict)
    ]
    known = [level for level in levels if level]
    return min(known, key=SCANNER_ORDER.index) if known else ""


def scanner_rating(effective_severity: str, scanner_level: str) -> str:
    """ "HIGH (scanner, unverified)" when the proven severity is UNKNOWN and a scanner rated it."""
    if (effective_severity or "").upper() != "UNKNOWN" or not scanner_level:
        return ""
    return f"{scanner_level} (scanner, unverified)"
