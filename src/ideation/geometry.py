"""CAD compilation. Local meshing is restricted to known convex planar solids."""
import json
import math
import os
from dataclasses import dataclass
from urllib.parse import urlparse

import httpx
import numpy as np
import rhino3dm as r
from scipy.spatial import ConvexHull

from .contracts import Box, Cylinder, Sphere, Profile, Extrude, Boolean, Loft
from .errors import StudioError


def xyz(p):
    return [p.X, p.Y, p.Z]


def cad_to_viewer(points):
    a = np.asarray(points, dtype=float)
    return a[..., [0, 2, 1]] * [0.001, 0.001, -0.001]


def viewer_to_cad(points):
    a = np.asarray(points, dtype=float)
    return a[..., [0, 2, 1]] * [1000, -1000, 1000]


def display_delta_to_base(delta, scale):
    if not math.isfinite(scale) or scale <= 0:
        raise ValueError("invalid scale")
    return np.asarray(delta, dtype=float) / scale


def bounds(geometry, convex_planar=False):
    if convex_planar:
        vertices = np.array([xyz(v.Location) for v in geometry.Vertices])
        return np.array([vertices.min(axis=0), vertices.max(axis=0)])
    box = geometry.GetBoundingBox()
    return np.array([xyz(box.Min), xyz(box.Max)])


class ComputeAdapter:
    """Only fixed Rhino geometry endpoints; never accepts scripts or user URLs."""
    def __init__(self, url=None, key=None, transport=None):
        self.url = url or os.getenv("RHINO_COMPUTE_URL", "")
        self.key = key or os.getenv("RHINO_COMPUTE_KEY", "")
        parsed = urlparse(self.url)
        if not self.url or not self.key:
            raise StudioError("BLOCKED_COMPUTE", "Configure authorized Rhino.Compute URL and key")
        if parsed.username or parsed.password or parsed.query or parsed.fragment:
            raise StudioError("CONFIG", "Invalid Compute endpoint")
        if parsed.scheme != "https" and not (parsed.scheme == "http" and parsed.hostname in ("localhost", "127.0.0.1")):
            raise StudioError("CONFIG", "Compute requires HTTPS, except local loopback")
        self.transport = transport

    def call(self, endpoint, args):
        payload = json.dumps(args, default=lambda x: x.Encode(), allow_nan=False)
        try:
            with httpx.Client(timeout=float(os.getenv("MAX_JOB_SECONDS", "120")), transport=self.transport, follow_redirects=False) as client:
                response = client.post(self.url.rstrip("/") + "/rhino/geometry/" + endpoint,
                                       content=payload, headers={"RhinoComputeKey": self.key, "Content-Type": "application/json"})
                response.raise_for_status()
                data = response.json()
            if not isinstance(data, list) or not data or len(data) > 100:
                raise ValueError("empty or oversized result")
            result = [r.CommonObject.Decode(item) for item in data]
            if any(item is None or not item.IsValid for item in result):
                raise ValueError("invalid geometry")
            return result
        except (httpx.HTTPError, ValueError, TypeError, RuntimeError) as exc:
            raise StudioError("COMPUTE_FAILED", "Rhino.Compute operation failed; no version published") from exc

    def boolean(self, kind, left, right):
        suffix = kind.removeprefix("boolean_")
        if suffix not in ("union", "difference", "intersection"):
            raise StudioError("UNSUPPORTED", "Unknown boolean operation")
        if suffix == "union":
            return self.call("brep/createbooleanunion-breparray_double", [[left, right], 0.01])
        return self.call("brep/createboolean" + suffix + "-brep_brep_double", [left, right, 0.01])

    def loft(self, curves, closed):
        unset = {"X": r.Point3d.Unset.X, "Y": r.Point3d.Unset.Y, "Z": r.Point3d.Unset.Z}
        return self.call("brep/createfromloft-curvearray_point3d_point3d_lofttype_bool", [curves, unset, unset, 0, closed])

    def mesh(self, brep):
        params = r.MeshingParameters()
        params.Tolerance = 0.05
        meshes = self.call("mesh/createfrombrep-brep_meshingparameters", [brep, params])
        vertices, triangles = [], []
        for mesh in meshes:
            if not isinstance(mesh, r.Mesh):
                raise StudioError("INVALID_MESH", "Compute did not return meshes")
            offset = len(vertices)
            vertices.extend(xyz(v) for v in mesh.Vertices)
            for a, b, c, d in mesh.Faces:
                triangles.append([offset+a, offset+b, offset+c])
                if c != d:
                    triangles.append([offset+a, offset+c, offset+d])
        return np.asarray(vertices), np.asarray(triangles)


@dataclass
class CADObject:
    spec: object
    brep: object
    convex_planar: bool
    require_solid: bool = True


class GeometryEngine:
    def __init__(self, compute=None):
        self.compute = compute

    def require_compute(self):
        if self.compute is None:
            raise StudioError("BLOCKED_COMPUTE", "This operation needs a configured Rhino.Compute engine")
        return self.compute

    def compile(self, ir):
        curves, objects = {}, {}
        for obj in ir.objects:
            convex, solid = False, True
            if isinstance(obj, Profile):
                curves[obj.id] = r.PolylineCurve([r.Point3d(*p) for p in obj.points])
                continue
            if isinstance(obj, Box):
                minimum = np.array(obj.origin)
                maximum = minimum + obj.size
                brep = r.Brep.CreateFromBox(r.Box(r.BoundingBox(r.Point3d(*minimum), r.Point3d(*maximum))))
                brep.Transform(r.Transform.Rotation(math.radians(obj.rotation_z_deg), r.Vector3d(0, 0, 1), r.Point3d(*obj.origin)))
                convex = True
            elif isinstance(obj, Extrude):
                extrusion = r.Extrusion.Create(curves[obj.profile_id], obj.height, True)
                if extrusion is None:
                    raise StudioError("INVALID_CAD", "Extrusion failed")
                brep = extrusion.ToBrep(True)
                convex = True
            elif isinstance(obj, Cylinder):
                brep = r.Cylinder(r.Circle(r.Point3d(*obj.origin), obj.radius), obj.height).ToBrep(True, True)
            elif isinstance(obj, Sphere):
                brep = r.Sphere(r.Point3d(*obj.origin), obj.radius).ToBrep()
            elif isinstance(obj, Boolean):
                results = self.require_compute().boolean(obj.type, objects[obj.target_id].brep, objects[obj.tool_id].brep)
                if len(results) != 1:
                    raise StudioError("UNSUPPORTED_RESULT", "Phase 00 requires one connected boolean result")
                brep = results[0]
                del objects[obj.target_id], objects[obj.tool_id]
            elif isinstance(obj, Loft):
                results = self.require_compute().loft([curves[x] for x in obj.profile_ids], obj.closed)
                if len(results) != 1:
                    raise StudioError("UNSUPPORTED_RESULT", "Phase 00 requires one loft Brep")
                brep, solid = results[0], False
            else:
                raise StudioError("UNSUPPORTED", "Unknown geometry operation")
            objects[obj.id] = CADObject(obj, brep, convex, solid)
        for op in ir.operations:
            g = objects[op.target_id].brep
            pivot = r.Point3d(*op.pivot_mm)
            for matrix in [r.Transform.Scale(pivot, op.scale),
                           r.Transform.Rotation(math.radians(op.rotation_z_deg), r.Vector3d(0, 0, 1), pivot),
                           r.Transform.Translation(*op.translation_mm)]:
                if not g.Transform(matrix):
                    raise StudioError("TRANSFORM_FAILED", "CAD transform failed")
        for item in objects.values():
            self.validate(item.brep, item.require_solid)
        all_bounds = np.stack([bounds(x.brep, x.convex_planar) for x in objects.values()])
        overall = np.array([all_bounds[:, 0].min(axis=0), all_bounds[:, 1].max(axis=0)])
        for constraint in ir.constraints:
            if abs(overall[1, 2] - overall[0, 2] - constraint.value) > 0.1:
                raise StudioError("CONSTRAINT_FAILED", "Overall height differs from requested dimension")
        return list(objects.values())

    @staticmethod
    def validate(brep, require_solid=True):
        if not isinstance(brep, r.Brep) or not brep.IsValid or (require_solid and not brep.IsSolid):
            raise StudioError("INVALID_CAD", "CAD is invalid or required solid is open")
        b = bounds(brep)
        if not np.isfinite(b).all() or np.abs(b).max() > 1e8 or np.max(b[1]-b[0]) < 0.001:
            raise StudioError("INVALID_BOUNDS", "CAD bounds outside limits")

    def tessellate(self, brep, convex_planar):
        if not convex_planar:
            return self.require_compute().mesh(brep)
        # Only compiler-certified boxes and convex profile extrusions reach this path.
        # Vertices are read from the persisted CAD, never regenerated from IR.
        vertices = np.array([xyz(v.Location) for v in brep.Vertices])
        hull = ConvexHull(vertices)
        triangles = hull.simplices.copy()
        for i, triangle in enumerate(triangles):
            a, b, c = vertices[triangle]
            if np.dot(np.cross(b-a, c-a), hull.equations[i, :3]) < 0:
                triangles[i] = triangle[[0, 2, 1]]
        return vertices, triangles
