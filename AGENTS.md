# IDEATION STUDIO

Read docs/DEVELOPMENT_SPEC.md and docs/IMPLEMENTATION_STATUS.md before changes.
Keep the Phase 00 geometry gate explicitly BLOCKED until real-engine validation passes.
User has prioritized an installable iPad PWA with browser-local CAD generation/revision
after the initial POC. Do not claim the full AI MVP gate passed.
Never label fixture/Fake output as AI-generated. Never replace failed geometry with a box.
CAD is mm Z-up; GLB is m Y-up. Derive meshes from the same validated CAD.
Publish new immutable version directories only after all validation succeeds.
Keep real adapters separate from test doubles. Do not log credentials or user inputs.
Record actual tests, blocked integration and unperformed Rhino manual checks.
User additions: docs/ADR/002-ipad-delivery.md and docs/COSTS.md.
User now requests a full-screen canvas with compact translucent floating controls, no header
or decorative copy. Markup is revision intent, not a memo product. A browser-local CAD
creation/revision path is authorized while freeform AI interpretation remains BLOCKED.
The browser compiler may tessellate only its own convex boxes and the four verified planar
fixtures. Do not generalize convex hull tessellation to arbitrary imported CAD.
