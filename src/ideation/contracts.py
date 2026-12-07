from __future__ import annotations

from typing import Annotated, Literal, Optional, Union
from uuid import UUID, uuid5, NAMESPACE_URL
import numpy as np
from pydantic import BaseModel, ConfigDict, Field, model_validator

Number = Annotated[float, Field(ge=-1e7, le=1e7, allow_inf_nan=False, strict=True)]
Positive = Annotated[float, Field(gt=0, le=1e7, allow_inf_nan=False, strict=True)]
Vec = Annotated[list[Number], Field(min_length=3, max_length=3)]
Identifier = Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{1,80}$")]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


class ObjectBase(Strict):
    id: Identifier
    name: Annotated[str, Field(min_length=1, max_length=120)]
    layer: Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{1,60}$")]


class Box(ObjectBase):
    type: Literal["box"]
    size: Annotated[list[Positive], Field(min_length=3, max_length=3)]
    origin: Vec
    rotation_z_deg: Number


class Cylinder(ObjectBase):
    type: Literal["cylinder"]
    radius: Positive
    height: Positive
    origin: Vec


class Sphere(ObjectBase):
    type: Literal["sphere"]
    radius: Positive
    origin: Vec


def profile_points(points):
    p = np.asarray(points, dtype=float)
    if len(p) < 4 or not np.allclose(p[0], p[-1], atol=1e-7, rtol=0):
        raise ValueError("profile must explicitly close with >= 3 corners")
    if len(set(map(tuple, p[:-1]))) != len(p)-1:
        raise ValueError("duplicate profile corners")
    normal = np.cross(p[1]-p[0], p[2]-p[1])
    if np.linalg.norm(normal) < 1e-8:
        raise ValueError("degenerate profile")
    normal = normal / np.linalg.norm(normal)
    if np.abs((p-p[0]) @ normal).max() > 1e-7:
        raise ValueError("profile must be planar")
    # Consistent winding defines the extrusion normal; reject concave/self-crossing loops.
    corners = p[:-1]
    for i in range(len(corners)):
        edge = corners[(i+1) % len(corners)] - corners[i]
        for j in range(len(corners)):
            if j in (i, (i+1) % len(corners)):
                continue
            d = corners[j] - corners[i]
            if np.dot(np.cross(edge, d), normal) <= 1e-8:
                raise ValueError("profile must be simple, strictly convex with consistent winding")
    return points


class Profile(ObjectBase):
    type: Literal["planar_profile"]
    points: Annotated[list[Vec], Field(min_length=4, max_length=65)]

    @model_validator(mode="after")
    def validate_profile(self):
        profile_points(self.points)
        return self


class Extrude(ObjectBase):
    type: Literal["extrude"]
    profile_id: Identifier
    height: Positive
    cap: Literal[True]


class Boolean(ObjectBase):
    type: Literal["boolean_difference", "boolean_union", "boolean_intersection"]
    target_id: Identifier
    tool_id: Identifier


class Loft(ObjectBase):
    type: Literal["loft"]
    profile_ids: Annotated[list[Identifier], Field(min_length=2, max_length=16)]
    closed: bool


class Transform(Strict):
    op: Literal["transform"]
    target_id: Identifier
    translation_mm: Vec
    rotation_z_deg: Number
    pivot_mm: Vec
    scale: Annotated[float, Field(gt=0, le=100, allow_inf_nan=False)]


class Constraint(Strict):
    kind: Literal["overall_height_mm"]
    value: Positive


Geometry = Union[Box, Cylinder, Sphere, Profile, Extrude, Boolean, Loft]


class DesignIR(Strict):
    schema_version: Literal[1]
    unit: Literal["mm"]
    axis: Literal["Z_UP_RH"]
    model_type: Literal["CAD"]
    assumptions: Annotated[list[str], Field(max_length=32)]
    objects: Annotated[list[Geometry], Field(min_length=1, max_length=100)]
    operations: Annotated[list[Transform], Field(max_length=100)]
    constraints: Annotated[list[Constraint], Field(max_length=20)]

    @model_validator(mode="after")
    def references(self):
        seen = {}
        consumed = set()
        for obj in self.objects:
            if obj.id in seen:
                raise ValueError("duplicate object ID")
            refs = []
            if isinstance(obj, Extrude):
                refs = [obj.profile_id]
            elif isinstance(obj, Boolean):
                refs = [obj.target_id, obj.tool_id]
                if obj.target_id == obj.tool_id:
                    raise ValueError("boolean operands must differ")
            elif isinstance(obj, Loft):
                refs = obj.profile_ids
                if len(set(refs)) != len(refs):
                    raise ValueError("loft profiles must differ")
            for ref in refs:
                if ref not in seen or ref in consumed:
                    raise ValueError("missing, forward or consumed reference")
                if isinstance(obj, (Extrude, Loft)) and not isinstance(seen[ref], Profile):
                    raise ValueError("profile reference required")
                if isinstance(obj, Boolean) and isinstance(seen[ref], Profile):
                    raise ValueError("boolean operand must be a solid")
            if isinstance(obj, Boolean):
                consumed.update(refs)
            seen[obj.id] = obj
        for op in self.operations:
            if op.target_id not in seen or op.target_id in consumed or isinstance(seen[op.target_id], Profile):
                raise ValueError("transform requires a final model object")
        if not any(not isinstance(o, Profile) and o.id not in consumed for o in self.objects):
            raise ValueError("plan has no model geometry")
        return self


class PlanResponse(Strict):
    status: Literal["plan", "needs_clarification", "unsupported"]
    summary: str
    questions: list[str]
    plan: Optional[DesignIR]

    @model_validator(mode="after")
    def check_status(self):
        if (self.status == "plan") != (self.plan is not None):
            raise ValueError("status/plan mismatch")
        return self


def stable_id(value):
    try:
        return str(UUID(value))
    except ValueError:
        return str(uuid5(NAMESPACE_URL, "ideation-studio/object/" + value))


def normalize_ids(ir):
    data = ir.model_dump(mode="json")
    for obj in data["objects"]:
        for key in ("id", "profile_id", "target_id", "tool_id"):
            if key in obj:
                obj[key] = stable_id(obj[key])
        if "profile_ids" in obj:
            obj["profile_ids"] = [stable_id(x) for x in obj["profile_ids"]]
    for op in data["operations"]:
        op["target_id"] = stable_id(op["target_id"])
    return DesignIR.model_validate(data)
