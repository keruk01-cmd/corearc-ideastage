"""Opt-in real engine gate. Never count skipped tests as validation."""
import json
import os
from pathlib import Path

import pytest

from ideation.contracts import DesignIR
from ideation.geometry import ComputeAdapter, GeometryEngine
from ideation.pipeline import publish

pytestmark = pytest.mark.skipif(os.getenv("IDEATION_LIVE_COMPUTE") != "1", reason="Live Compute not explicitly configured/enabled")


@pytest.mark.parametrize("name", ["F01-box", "F02-rotated-masses", "F03-courtyard", "F04-sloped-prism", "F05-loft", "F09-courtyard-void"])
def test_live_engine_gate(tmp_path, name):
    path = Path(__file__).resolve().parents[1] / "packages/geometry-fixtures" / (name + ".json")
    result = publish(DesignIR.model_validate_json(path.read_text()), tmp_path, GeometryEngine(ComputeAdapter()))
    report = json.loads((result / "validation.json").read_text())
    assert report["status"] == "CAD_VALIDATED"
    # Actual Rhino desktop editing still requires the separate manual checklist.
