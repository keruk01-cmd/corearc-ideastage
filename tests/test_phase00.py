import copy
import hashlib
import json
from pathlib import Path
from types import SimpleNamespace

import httpx
import numpy as np
import pytest
import rhino3dm as r
from PIL import Image
from pydantic import ValidationError

from ideation.ai import FakePlanner, OpenAIPlanner, prepare_images
from ideation.contracts import DesignIR, PlanResponse, normalize_ids
from ideation.errors import StudioError
from ideation.geometry import GeometryEngine, ComputeAdapter, cad_to_viewer, viewer_to_cad, display_delta_to_base, bounds
from ideation.glb import read_glb_positions
from ideation.pipeline import publish

FIXTURES = Path(__file__).resolve().parents[1] / "packages/geometry-fixtures"


def fixture(name):
    return json.loads((FIXTURES / (name + ".json")).read_text(encoding="utf-8"))


def ir(name="F01-box"):
    return DesignIR.model_validate(fixture(name))


@pytest.mark.parametrize("name,count", [("F01-box",1), ("F02-rotated-masses",3), ("F04-sloped-prism",1), ("F08-scale-and-move",1)])
def test_real_cad_glb_roundtrip(tmp_path, name, count):
    result = publish(ir(name), tmp_path)
    doc = r.File3dm.Read(str(result / "model.3dm"))
    assert doc.Settings.ModelUnitSystem == r.UnitSystem.Millimeters
    assert len(doc.Objects) == count
    for obj in doc.Objects:
        assert isinstance(obj.Geometry, r.Brep)
        assert obj.Geometry.IsValid and obj.Geometry.IsSolid
        assert str(obj.Attributes.Id) == obj.Attributes.GetUserString("object_id")
    mesh = read_glb_positions(result / "model.glb")
    manifest = json.loads((result / "manifest.json").read_text())
    assert set(mesh) == {o["object_id"] for o in manifest["objects"]}
    for entry in manifest["objects"]:
        pts = viewer_to_cad(mesh[entry["object_id"]])
        assert np.allclose([pts.min(axis=0), pts.max(axis=0)], entry["bounds_mm"], atol=0.1, rtol=0)


def test_exact_box_dimensions(tmp_path):
    result = publish(ir(), tmp_path)
    doc = r.File3dm.Read(str(result / "model.3dm"))
    assert np.allclose(bounds(doc.Objects[0].Geometry), [[0,0,0],[12000,12000,4000]])
    p = next(iter(read_glb_positions(result / "model.glb").values()))
    assert np.allclose([p.min(axis=0),p.max(axis=0)], [[0,0,-12],[12,4,0]])


def test_sloped_roof_is_not_box():
    g = GeometryEngine().compile(normalize_ids(ir("F04-sloped-prism")))[0].brep
    corners = {(round(v.Location.X),round(v.Location.Z)) for v in g.Vertices}
    assert (0,4000) in corners and (12000,6000) in corners
    assert (0,6000) not in corners


def test_rotation_pivot_and_volume():
    objects = GeometryEngine().compile(ir("F02-rotated-masses"))
    vertices, triangles = GeometryEngine().tessellate(objects[1].brep, True)
    assert any(np.allclose(p,[0,0,4000]) for p in vertices)
    assert np.allclose(bounds(objects[1].brep)[0], [-12000*np.sin(np.pi/12),0,4000])
    volume = sum(np.dot(vertices[a], np.cross(vertices[b], vertices[c]))/6 for a,b,c in triangles)
    assert volume == pytest.approx(12000*12000*4000)


def test_axis_scale_and_original_preservation(tmp_path):
    original = ir("F08-scale-and-move")
    before = original.model_dump_json()
    result = publish(original, tmp_path, scale=2)
    base = r.File3dm.Read(str(result / "master.3dm"))
    export = r.File3dm.Read(str(result / "model.3dm"))
    assert np.allclose(bounds(base.Objects[0].Geometry), [[0,0,750],[12000,12000,4750]])
    assert np.allclose(bounds(export.Objects[0].Geometry), [[0,0,1500],[24000,24000,9500]])
    assert original.model_dump_json() == before
    assert np.allclose(display_delta_to_base([0,0,1500],2), [0,0,750])
    points = np.array([[1,2,3],[-8000,1500,-4]])
    assert np.allclose(viewer_to_cad(cad_to_viewer(points)), points)


@pytest.mark.parametrize("name", ["F03-courtyard", "F05-loft", "F09-courtyard-void"])
def test_advanced_fixtures_explicitly_blocked_without_compute(tmp_path, name):
    with pytest.raises(StudioError, match="Rhino.Compute") as error:
        publish(ir(name), tmp_path)
    assert error.value.code == "BLOCKED_COMPUTE"
    assert not list(tmp_path.iterdir())


@pytest.mark.parametrize("change", [
    lambda x: x["objects"][0].update(size=[-1,2,3]),
    lambda x: x["objects"][0].update(size=[float("nan"),2,3]),
    lambda x: x["objects"][0].update(origin=[float("inf"),0,0]),
    lambda x: x["objects"][0].update(origin=[1e9,0,0]),
    lambda x: x["objects"][0].update(type="execute_python", code="print('not allowed')"),
    lambda x: x["objects"].append(copy.deepcopy(x["objects"][0])),
    lambda x: x.update(unit="m"),
    lambda x: x.update(extra="not allowed"),
    lambda x: x.update(objects=[]),
])
def test_untrusted_plan_rejected(change):
    data = fixture("F01-box")
    change(data)
    with pytest.raises(ValidationError):
        DesignIR.model_validate(data)


def test_invalid_dependencies():
    data = fixture("F03-courtyard")
    data["objects"][2]["tool_id"] = "missing"
    with pytest.raises(ValidationError):
        DesignIR.model_validate(data)
    data = fixture("F05-loft")
    data["objects"].reverse()
    with pytest.raises(ValidationError):
        DesignIR.model_validate(data)


@pytest.mark.parametrize("points", [
    [[0,0,0],[10,0,0],[10,10,1],[0,10,0],[0,0,0]],
    [[0,0,0],[10,10,0],[0,10,0],[10,0,0],[0,0,0]],
    [[0,0,0],[10,0,0],[5,5,0],[10,10,0],[0,10,0],[0,0,0]],
    [[0,0,0],[10,0,0],[10,10,0],[0,10,0]],
])
def test_bad_profiles(points):
    data = fixture("F04-sloped-prism")
    data["objects"][0]["points"] = points
    with pytest.raises(ValidationError):
        DesignIR.model_validate(data)


def test_stable_ids():
    one = normalize_ids(ir())
    assert one == normalize_ids(one) == normalize_ids(ir())


def test_atomic_failure_keeps_previous_version(tmp_path):
    first = publish(ir(), tmp_path)
    before = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in first.iterdir()}
    class FailingMesh(GeometryEngine):
        def tessellate(self, *args):
            raise StudioError("TEST_FAILURE", "Deliberate tessellation failure")
    with pytest.raises(StudioError):
        publish(ir(), tmp_path, FailingMesh())
    assert list(tmp_path.iterdir()) == [first]
    assert before == {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in first.iterdir()}
    second = publish(ir(), tmp_path)
    assert second != first and first.exists()


def test_mismatching_mesh_never_publishes(tmp_path):
    class WrongMesh(GeometryEngine):
        def tessellate(self, *args):
            vertices, faces = super().tessellate(*args)
            return vertices + [100,0,0], faces
    with pytest.raises(StudioError) as exc:
        publish(ir(), tmp_path, WrongMesh())
    assert exc.value.code == "CAD_GLB_MISMATCH"
    assert not list(tmp_path.iterdir())


def test_height_constraint(tmp_path):
    data = fixture("F01-box")
    data["constraints"] = [{"kind":"overall_height_mm","value":5000}]
    with pytest.raises(StudioError) as exc:
        publish(DesignIR.model_validate(data), tmp_path)
    assert exc.value.code == "CONSTRAINT_FAILED"


def test_multiple_sketches_preserve_originals(tmp_path):
    paths = []
    for i in range(2):
        path = tmp_path / f"sketch{i}.png"
        Image.new("RGB", (20,20), "white").save(path)
        paths.append(path)
    content, sources = prepare_images(paths)
    assert len(content) == len(sources) == 2
    assert sources[0][1] == paths[0].read_bytes()
    response, metadata = FakePlanner(fixture("fake-plan")).plan("two sketches",content,"box")
    result = publish(response.plan, tmp_path / "versions", provenance=metadata, sources=sources)
    assert (result / "sources/000.png").read_bytes() == paths[0].read_bytes()
    report = json.loads((result / "validation.json").read_text())
    assert report["provenance"]["is_ai_generated"] is False


def test_invalid_image(tmp_path):
    path = tmp_path / "fake.png"
    path.write_bytes(b"not an image")
    with pytest.raises(StudioError):
        prepare_images([path])


def test_ambiguity_not_a_generated_model():
    result, metadata = FakePlanner(fixture("F06-conflicting-dimensions")).plan("",[],"box")
    assert result.status == "needs_clarification" and result.plan is None
    assert metadata["is_ai_generated"] is False


def test_openai_adapter_request_contract():
    captured = {}
    def parse(**kwargs):
        captured.update(kwargs)
        return SimpleNamespace(status="completed", output=[], output_parsed=PlanResponse.model_validate(fixture("fake-plan")), id="test", usage=None)
    planner = OpenAIPlanner(client=SimpleNamespace(responses=SimpleNamespace(parse=parse)), model="test-model")
    result, metadata = planner.plan("make a box", [{"type":"input_image","image_url":"data:image/png;base64,test"}]*2, "box")
    assert captured["text_format"] is PlanResponse and captured["store"] is False
    assert len(captured["input"][0]["content"]) == 3
    assert result.status == "plan" and metadata["model"] == "test-model"


@pytest.mark.parametrize("status,content,code", [
    ("incomplete", [], "AI_INCOMPLETE"),
    ("completed", [SimpleNamespace(type="refusal")], "AI_REFUSAL"),
    ("completed", [], "AI_INVALID_PLAN"),
])
def test_openai_failures_do_not_fallback(status, content, code):
    response = SimpleNamespace(status=status, output=[SimpleNamespace(content=content)], output_parsed=None)
    planner = OpenAIPlanner(client=SimpleNamespace(responses=SimpleNamespace(parse=lambda **kw: response)), model="test-model")
    with pytest.raises(StudioError) as exc:
        planner.plan("box", [], "box")
    assert exc.value.code == code


def test_compute_http_contract_and_failure():
    calls = []
    def handler(request):
        calls.append((str(request.url), json.loads(request.content), request.headers["RhinoComputeKey"]))
        return httpx.Response(200, json=[])
    adapter = ComputeAdapter("http://localhost:6500", "test-key", httpx.MockTransport(handler))
    box = GeometryEngine().compile(ir())[0].brep
    with pytest.raises(StudioError) as exc:
        adapter.boolean("boolean_difference", box, box)
    assert exc.value.code == "COMPUTE_FAILED"
    assert calls[0][0].endswith("createbooleandifference-brep_brep_double")
    assert calls[0][2] == "test-key"


@pytest.mark.parametrize("scale", [0,-1,float("inf"),float("nan"),1000])
def test_bad_scale(scale,tmp_path):
    with pytest.raises(StudioError):
        publish(ir(),tmp_path,scale=scale)
