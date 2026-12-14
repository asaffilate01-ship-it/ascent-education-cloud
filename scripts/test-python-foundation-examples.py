"""Run trusted, checked-in original worked examples only, never user input.

The subprocess is bounded and uses an empty working directory. The static
checks are curriculum guardrails, not an execution sandbox for untrusted code.
"""
import ast
import json
from pathlib import Path
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
course = json.loads((root / "src/data/python-foundation-drafts.json").read_text(encoding="utf-8"))
assert course["status"] == "draft_review_required"
assert len(course["sessions"]) == 24
assert len(course["weeks"]) == 8
expected_ids = {
    f"UP-PY-FND-W{week:02d}-S{session}"
    for week in range(1, 9) for session in range(1, 4)
}
assert {row["id"] for row in course["sessions"]} == expected_ids
allowed_imports = {"statistics", "csv", "io", "json"}
blocked_names = {"open", "eval", "exec", "compile", "__import__", "input"}
for row in course["sessions"]:
    assert row["id"] == f"UP-PY-FND-W{row['week']:02d}-S{row['session']}"
    assert row["proposedMinutes"] == 60 and len(row["practice"]) == 2
    tree = ast.parse(row["code"], filename=row["id"])
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            assert all(item.name in allowed_imports for item in node.names), row["id"]
        if isinstance(node, ast.ImportFrom):
            assert node.level == 0 and node.module in allowed_imports, row["id"]
        if isinstance(node, ast.Name):
            assert node.id not in blocked_names, row["id"]
    with tempfile.TemporaryDirectory(prefix="up-python-draft-") as folder:
        result = subprocess.run(
            [sys.executable, "-I", "-S", "-c", row["code"]],
            cwd=folder,
            stdin=subprocess.DEVNULL,
            capture_output=True,
            text=True,
            timeout=5,
            check=False,
        )
        assert result.returncode == 0, (row["id"], result.stderr)
        assert not result.stderr, (row["id"], result.stderr)
        assert result.stdout == row["output"] + "\n", (row["id"], result.stdout)
        assert not list(Path(folder).iterdir()), row["id"]
    print(f"{row['id']} expected output verified")
print("All 24 original worked examples verified; academic review remains separate.")
