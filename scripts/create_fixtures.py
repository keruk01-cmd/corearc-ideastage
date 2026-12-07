"""Deterministic fixtures are explicit IR, not AI output."""
import copy
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "packages/geometry-fixtures"


def box(id="mass_001", origin=(0, 0, 0), rotation=0, size=(12000, 12000, 4000)):
    return dict(id=id, name=id, layer="MASS", type="box", size=list(size), origin=list(origin), rotation_z_deg=rotation)


def profile(id, z=0, width=12000, depth=12000):
    return dict(id=id, name=id, layer="PROFILE", type="planar_profile", points=[[0,0,z],[width,0,z],[width,depth,z],[0,depth,z],[0,0,z]])


def plan(objects, operations=None):
    return dict(schema_version=1, unit="mm", axis="Z_UP_RH", model_type="CAD", assumptions=[], objects=objects, operations=operations or [], constraints=[])


fixtures = {
    "F01-box": plan([box()]),
    "F02-rotated-masses": plan([box(f"mass_{i}", (0,0,4000*i), i*15) for i in range(3)]),
    "F03-courtyard": plan([box("outer"), box("cutter", (4000,4000,-100), size=(4000,4000,4200)), dict(id="courtyard", name="Courtyard", layer="MASS", type="boolean_difference", target_id="outer", tool_id="cutter")]),
    "F04-sloped-prism": plan([dict(id="profile", name="Sloped roof profile", layer="PROFILE", type="planar_profile", points=[[0,0,0],[12000,0,0],[12000,0,6000],[0,0,4000],[0,0,0]]), dict(id="wedge", name="Sloped roof prism", layer="MASS", type="extrude", profile_id="profile", height=8000, cap=True)]),
    "F05-loft": plan([profile("p0"), profile("p1", 4000, 8000, 10000), profile("p2", 8000, 10000, 8000), dict(id="loft", name="Three sections", layer="MASS", type="loft", profile_ids=["p0","p1","p2"], closed=False)]),
    "F06-conflicting-dimensions": dict(status="needs_clarification", summary="Two sketches disagree on overall height", questions=["Which overall height is correct: 4000 mm or 6000 mm?"], plan=None),
    "F07-invalid": plan([dict(box(), size=[-1,12000,4000])]),
    "F08-scale-and-move": plan([box()], [dict(op="transform", target_id="mass_001", translation_mm=[0,0,750], rotation_z_deg=0, pivot_mm=[0,0,0], scale=1)]),
    "F09-courtyard-void": plan([box("outer", size=(12000,12000,8000)), box("void", (3000,3000,1000), size=(6000,6000,6000)), dict(id="hollow", name="Internal void", layer="MASS", type="boolean_difference", target_id="outer", tool_id="void")]),
}

if __name__ == "__main__":
    ROOT.mkdir(parents=True, exist_ok=True)
    for name, data in fixtures.items():
        (ROOT / (name + ".json")).write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    fake = dict(status="plan", summary="Explicit fake fixture", questions=[], plan=copy.deepcopy(fixtures["F01-box"]))
    (ROOT / "fake-plan.json").write_text(json.dumps(fake, indent=2) + "\n", encoding="utf-8")
