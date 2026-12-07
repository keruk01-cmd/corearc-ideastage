import hashlib
import json
import math
from pathlib import Path
import shutil
import tempfile
import time
from uuid import uuid4, UUID

import numpy as np
import rhino3dm as r
from .contracts import normalize_ids
from .geometry import GeometryEngine, bounds, cad_to_viewer, viewer_to_cad
from .glb import write_glb, read_glb_positions
from .errors import StudioError


def save_json(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8")


def write_cad(path, items, scale):
    doc = r.File3dm()
    doc.Settings.ModelUnitSystem = r.UnitSystem.Millimeters
    doc.Settings.ModelAbsoluteTolerance = 0.01
    layers = {}
    for item in items:
        g = item.brep.Duplicate()
        if not g.Transform(r.Transform.Scale(r.Point3d(0, 0, 0), scale)):
            raise StudioError("TRANSFORM_FAILED", "Export scaling failed")
        attrs = r.ObjectAttributes()
        attrs.Id = UUID(item.spec.id)
        attrs.Name = item.spec.name
        attrs.SetUserString("object_id", item.spec.id)
        if item.spec.layer not in layers:
            layer = r.Layer()
            layer.Name = item.spec.layer
            layers[item.spec.layer] = doc.Layers.Add(layer)
        attrs.LayerIndex = layers[item.spec.layer]
        doc.Objects.AddBrep(g, attrs)
    if not doc.Write(str(path), 8):
        raise StudioError("WRITE_FAILED", "Could not write CAD")


def publish(ir, root, engine=None, scale=1.0, provenance=None, sources=None):
    if not math.isfinite(scale) or not 0.001 <= scale <= 100:
        raise StudioError("INVALID_SCALE", "Export scale must be between 0.001 and 100")
    engine = engine or GeometryEngine()
    start = time.monotonic()
    normalized = normalize_ids(ir)
    items = engine.compile(normalized)
    root = Path(root)
    root.mkdir(parents=True, exist_ok=True)
    # Atomic directory rename on the same volume. Never overwrite a prior version.
    staging = Path(tempfile.mkdtemp(prefix=".pending-", dir=root))
    version_id = str(uuid4())
    try:
        write_cad(staging / "master.3dm", items, 1.0)
        write_cad(staging / "model.3dm", items, scale)
        doc = r.File3dm.Read(str(staging / "model.3dm"))
        if doc is None or doc.Settings.ModelUnitSystem != r.UnitSystem.Millimeters or len(doc.Objects) != len(items):
            raise StudioError("INVALID_CAD", "CAD round-trip failed")
        specs = {x.spec.id: x for x in items}
        meshes, manifest = [], []
        for obj in doc.Objects:
            object_id = obj.Attributes.GetUserString("object_id")
            item = specs[object_id]
            engine.validate(obj.Geometry, item.require_solid)
            vertices, faces = engine.tessellate(obj.Geometry, item.convex_planar)
            meshes.append((object_id, item.spec.name, cad_to_viewer(vertices), faces))
            manifest.append({"object_id": object_id, "cad_guid": str(obj.Attributes.Id), "glb_node": len(meshes)-1,
                             "bounds_mm": bounds(obj.Geometry, item.convex_planar).tolist(), "is_solid": obj.Geometry.IsSolid,
                             "mesh_triangles": len(faces), "tessellation": "exact_convex_planar" if item.convex_planar else "rhino_compute"})
        write_glb(staging / "model.glb", meshes)
        decoded = read_glb_positions(staging / "model.glb")
        if set(decoded) != set(specs):
            raise StudioError("ID_MISMATCH", "CAD and GLB IDs differ")
        maximum_error = 0.0
        for entry in manifest:
            p = viewer_to_cad(decoded[entry["object_id"]])
            mesh_bounds = np.array([p.min(axis=0), p.max(axis=0)])
            error = float(np.abs(mesh_bounds-np.array(entry["bounds_mm"])).max())
            maximum_error = max(maximum_error, error)
            if error > 0.1:
                raise StudioError("CAD_GLB_MISMATCH", "CAD and GLB bounds differ by more than 0.1 mm")
        save_json(staging / "design-ir.json", normalized.model_dump(mode="json"))
        save_json(staging / "manifest.json", {"version_id": version_id, "cad_unit": "mm", "cad_axis": "Z_UP_RH", "glb_unit": "m", "glb_axis": "Y_UP_RH", "scale_factor": scale, "objects": manifest})
        source_records = []
        if sources:
            (staging / "sources").mkdir()
            for index, (suffix, data) in enumerate(sources):
                if suffix not in (".txt", ".png", ".jpg", ".json"):
                    raise StudioError("INVALID_INPUT", "Unsupported source format")
                name = f"sources/{index:03d}{suffix}"
                (staging / name).write_bytes(data)
                source_records.append({"file": name, "sha256": hashlib.sha256(data).hexdigest()})
        save_json(staging / "validation.json", {"status": "CAD_VALIDATED", "scope": "automated CAD validity, solid state, ID and bounding-box round-trip; not full surface comparison", "max_bounds_error_mm": maximum_error,
                  "rhino_manual_edit": "NOT_VERIFIED", "scale_factor": scale, "duration_seconds": time.monotonic()-start,
                  "provenance": provenance or {"provider": "explicit_ir", "is_ai_generated": False}, "sources": source_records})
        hashes = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in staging.iterdir() if p.is_file()}
        save_json(staging / "checksums.json", hashes)
        destination = root / version_id
        staging.rename(destination)
        return destination
    except BaseException:
        shutil.rmtree(staging)
        raise
