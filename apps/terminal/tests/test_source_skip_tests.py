"""A source scope leaves test code out by default, as one "tests" row (gitleaks still reads it)."""

from reconix import store
from reconix.models import ScopeChanges
from reconix.store import report_view
from reconix.store.excluded_tests import TESTS_LABEL, excluded_label
from reconix.store.scope_edit_ai import apply_scope_changes
from reconix.widgets import ScopeManifestView

from .support import SIZE, run_to, run_ui_to

SOURCE_REQUEST = "review github.com/acme/app"


def test_the_source_template_leaves_tests_out_by_default():
    run_to("scope", SOURCE_REQUEST)
    assert store.get_scope().excluded_paths == [".git", "node_modules", "vendor", "secrets",
                                                "tests"]


def test_the_tests_entry_reads_as_one_row_only_on_a_source_scope():
    assert excluded_label("source", "tests") == TESTS_LABEL
    assert excluded_label("source", "Test") == TESTS_LABEL
    assert excluded_label("source", "vendor") == "vendor"
    assert excluded_label("web_url", "/tests") == "/tests"


def test_edit_scope_keeps_one_tests_entry_in_any_spelling():
    run_to("scope", SOURCE_REQUEST)
    store.edit_scope(excluded_paths=[".git", "Test", "./tests/", "docs"])
    assert store.get_scope().excluded_paths == [".git", "tests", "docs"]
    store.edit_scope(excluded_paths=[".git", "docs"])      # untick: scan the tests too
    assert "tests" not in store.get_scope().excluded_paths


def test_the_typed_edit_removes_the_tests_row_by_any_spelling():
    run_to("scope", SOURCE_REQUEST)
    apply_scope_changes(ScopeChanges(remove_excluded=["Test"]))
    assert "tests" not in store.get_scope().excluded_paths


def test_reports_show_the_tests_row_by_its_label():
    scope = {"kind": "source", "approved": True, "excluded_paths": [".git", "tests"],
             "allowed_actions": [], "allowed_methods": []}
    assert report_view.excluded_labels(scope) == [".git", TESTS_LABEL]
    rows = dict(report_view.scope_rows({"scope": scope, "methodology": []}))
    assert rows["Excluded paths"] == f".git, {TESTS_LABEL}"


async def test_the_scope_card_shows_one_tests_row_and_the_gitleaks_note(app):
    async with app.run_test(size=SIZE) as pilot:
        await run_ui_to(app, pilot, "scope", SOURCE_REQUEST)
        shown = str(app.screen.query_one(ScopeManifestView).render())
        assert TESTS_LABEL in shown
        assert shown.count("✗") == 5
        assert "gitleaks still reads test code" in shown
