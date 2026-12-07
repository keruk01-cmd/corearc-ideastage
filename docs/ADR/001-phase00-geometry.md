# ADR 001 — Phase 00 geometry and publication

Status: implemented for local convex planar solids; advanced engine integration unverified.

The repository was empty. Phase 00 is a single installable Python package with separate
contracts, AI, geometry, GLB and publication modules. Splitting deployments into
services/api, services/ai-worker and services/geometry-worker is deferred to Phase 01.
This preserves adapter boundaries without pretending to provide a running SaaS.

- rhino3dm 8.17 writes actual Breps, not meshes converted to triangle faces.
- Local boxes and strictly convex planar profile extrusions are meshed by a convex
  hull of vertices read back from the exported 3DM. This is exact for this restricted
  compiler-generated set. It is never used for arbitrary Breps, concave profiles,
  boolean results, sphere, cylinder or loft. Those require Rhino.Compute tessellation.
- Profiles are closed, planar, consistently wound and strictly convex. The winding
  establishes extrusion direction. Transform order: pivot scale, pivot Z rotation,
  then translation. General axis rotation, polylines as final objects, uncapped
  extrusion and arbitrary directional extrusions remain outside this implementation.
- Compute calls use a fixed endpoint registry with per-client authentication and
  timeouts, not the official client's mutable global URL/key or PythonEvaluate.
  Endpoint signatures were checked against compute-rhino3d 0.12.2 source. The package
  is not a runtime dependency. Actual server compatibility remains BLOCKED.
- Boolean results must contain one connected Brep. Loft may be an open Brep, with
  IsSolid recorded. Closed loft means closing the section sequence, not end-capping.
- UUID input IDs are preserved; human fixture IDs become deterministic UUIDv5 IDs.
  IDs are stable within an idea; workspace/idea scoping belongs to Phase 01.
- master.3dm is base geometry after plan transforms. model.3dm and model.glb apply
  export scale once. Input IR is never mutated. display_delta_to_base demonstrates
  conversion of an AI world-space delta (1500 mm / scale 2 = 750 base mm).
- Reopened 3DM geometry is validated before GLB creation. Manifest IDs, solid state,
  units and bounds are checked again against serialized GLB float32 positions.
  Bounding-box checks alone are not a general surface equivalence proof.
  rhino3dm's reopened Brep bounding box may include untrimmed surface bounds. For
  certified convex planar solids use actual CAD vertex extrema for exact bounds.
  Advanced curved/trimmed geometry still requires live validation of the bounding
  calculation; false-positive mismatch fails closed, never publishes silently.
- A temporary sibling directory is renamed to a unique version UUID only after all
  outputs validate. Failed jobs never overwrite prior versions. CLI subprocess timeout
  may leave an unpublished .pending directory; future storage GC must handle this.
- Phase 00 filesystem storage is a trusted local tool, not an authenticated API. No
  public server, tenant authorization, queue or multi-user immutability is claimed.

References:
- https://mcneel.github.io/rhino3dm/python/api/Extrusion.html
- https://github.com/openai/openai-python/blob/main/helpers.md
- https://developer.rhino3d.com/guides/compute/
