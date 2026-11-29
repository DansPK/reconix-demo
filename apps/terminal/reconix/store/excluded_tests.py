"""The "tests" entry of a source scope's excluded list: all test code, in one row.

The entry stays a plain string in the scope ("tests"), so it round-trips through the edit
form, the scope edit and reports. It stands for test folders (test, tests, __tests__, spec,
e2e, cypress, playwright) at any depth and files named like a test (*_test.*, test_*.py,
*.test.*, *.spec.*, conftest.py). gitleaks still reads that code (a real key in a test is
still a leak); the other tools skip it.
"""

TESTS_ENTRY = "tests"
TESTS_LABEL = "Tests (test folders and test files)"
TESTS_NOTE = "(gitleaks still reads test code: a real key in a test is still a leak)"


def _folder_key(path: str) -> str:
    """A folder path compared loosely: no case and no plural "s" per part, so "Test",
    "./tests/" and "tests" are the same entry."""
    parts = [part.lower() for part in path.strip().replace("\\", "/").strip("/").split("/")
             if part and part != "."]
    return "/".join(part[:-1] if len(part) > 1 and part.endswith("s") else part for part in parts)


def is_tests_entry(entry: str) -> bool:
    """True for the excluded entry that means test code ("tests", "Test", "./tests/")."""
    return _folder_key(str(entry)) == "test"


def excluded_label(kind: str, entry: str) -> str:
    """An excluded entry as a person reads it: a source scope's "tests" is one labelled
    row; every other entry is shown as it is."""
    if kind == "source" and is_tests_entry(entry):
        return TESTS_LABEL
    return entry
