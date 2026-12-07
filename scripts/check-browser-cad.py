"""Independent validation of browser-produced CAD against its GLB, never fixtures."""
import json
from pathlib import Path
import numpy as np
import rhino3dm as r
from ideation.glb import read_glb_positions

root = Path('apps/web/test-results/cad')
report = []
ids = []
for name, height in [('original', 4000), ('revised', 6000)]:
    doc = r.File3dm.Read(str(root / (name + '.3dm')))
    assert doc.Settings.ModelUnitSystem == r.UnitSystem.Millimeters
    assert len(doc.Objects) == 1
    obj = doc.Objects[0]
    assert isinstance(obj.Geometry, r.Brep)
    assert obj.Geometry.IsValid and obj.Geometry.IsSolid
    points = np.array([[v.Location.X, v.Location.Y, v.Location.Z] for v in obj.Geometry.Vertices])
    assert np.allclose(points.min(axis=0), [0, 0, 0])
    assert np.allclose(points.max(axis=0), [12000, 10000, height])
    oid = str(obj.Attributes.Id)
    ids.append(oid)
    glb = read_glb_positions(root / (name + '.glb'))
    assert list(glb) == [oid]
    mesh = glb[oid][:, [0, 2, 1]] * [1000, -1000, 1000]
    assert np.allclose(mesh.min(axis=0), points.min(axis=0), atol=.001)
    assert np.allclose(mesh.max(axis=0), points.max(axis=0), atol=.001)
    # Every emitted vertex belongs to the saved CAD's exact box corners.
    assert all(np.min(np.linalg.norm(points - vertex, axis=1)) < .001 for vertex in mesh)
    report.append({'version': name, 'cad_valid_solid': True, 'units': 'mm', 'bounds_mm': [points.min(axis=0).tolist(), points.max(axis=0).tolist()], 'mesh_vertices_match_cad': True})
assert ids[0] == ids[1], 'Stable CAD/GLB object ID changed during revision'
original = r.File3dm.Read('apps/web/public/samples/F02-rotated-masses/model.3dm')
targeted = r.File3dm.Read(str(root / 'targeted.3dm'))
meshes = read_glb_positions(root / 'targeted.glb')
assert len(targeted.Objects) == 3
for index, obj in enumerate(targeted.Objects):
    source = original.Objects[index]
    assert str(source.Attributes.Id) == str(obj.Attributes.Id)
    before = np.array([[v.Location.X, v.Location.Y, v.Location.Z] for v in source.Geometry.Vertices])
    after = np.array([[v.Location.X, v.Location.Y, v.Location.Z] for v in obj.Geometry.Vertices])
    assert obj.Geometry.IsValid and obj.Geometry.IsSolid
    assert np.allclose(after, before + ([1000, 0, 0] if index == 2 else [0, 0, 0]), atol=.001)
    mesh = meshes[str(obj.Attributes.Id)][:, [0, 2, 1]] * [1000, -1000, 1000]
    assert all(np.min(np.linalg.norm(after - vertex, axis=1)) < .002 for vertex in mesh)
report.append({'version': 'targeted', 'only_selected_object_moved_mm': [1000, 0, 0], 'unselected_objects_unchanged': True, 'mesh_vertices_match_cad': True})
Path('docs/TEST_REPORTS/pwa-preview/browser-cad.json').write_text(json.dumps({'stable_object_id': True, 'versions': report}, indent=2), encoding='utf-8')
print('Browser CAD: valid solids, exact dimensions, stable IDs, isolated target changes and matching GLB vertices')
