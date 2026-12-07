"""Offline reproducible samples. Does not call OpenAI or Rhino.Compute."""
import importlib.metadata
import json
import platform
from pathlib import Path

from ideation.contracts import DesignIR
from ideation.errors import StudioError
from ideation.pipeline import publish, save_json

ROOT = Path(__file__).resolve().parents[1]

rows = []
for name in ["F01-box", "F02-rotated-masses", "F03-courtyard", "F04-sloped-prism", "F05-loft", "F08-scale-and-move", "F09-courtyard-void"]:
    data = (ROOT / "packages/geometry-fixtures" / (name + ".json")).read_bytes()
    try:
        result = publish(DesignIR.model_validate_json(data), ROOT / "output/samples" / name,
                         scale=2 if name == "F08-scale-and-move" else 1,
                         sources=[(".json", data)])
        validation = json.loads((result / "validation.json").read_text())
        rows.append({"fixture": name, "status": "PASS", "path": result.relative_to(ROOT).as_posix(),
                     "max_bounds_error_mm": validation["max_bounds_error_mm"]})
    except StudioError as exc:
        rows.append({"fixture": name, "status": "BLOCKED" if exc.code.startswith("BLOCKED") else "FAILED", "error_code": exc.code})

report = {"python": platform.python_version(), "platform": platform.system(),
          "dependencies": {name: importlib.metadata.version(name) for name in ["rhino3dm", "pydantic", "numpy", "scipy", "openai", "pytest"]},
          "provider": "explicit_ir", "live_ai_tested": False, "live_compute_tested": False,
          "rhino_manual_edit": "NOT_VERIFIED", "phase00_gate": "BLOCKED", "fixtures": rows}
save_json(ROOT / "docs/TEST_REPORTS/phase00-fixtures.json", report)
print(json.dumps(report, indent=2))
if any(row["status"] == "FAILED" for row in rows):
    raise SystemExit(1)
