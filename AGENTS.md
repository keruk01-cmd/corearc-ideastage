# IDEATION STUDIO

Read docs/DEVELOPMENT_SPEC.md and docs/IMPLEMENTATION_STATUS.md before changes.
Latest user decisions in ADR 003-011 supersede historical CAD/UI requirements.

Latest override: ADR 011 — no end-user login. Developer connects company AI
credentials on the server; users open the iPad web app directly. See ADR 011. Credential availability and live
inference must be verified separately; do not assume subscription equals API credit.

## Non-negotiable delivery decisions — 2026-12-08

- The product MUST run on the representative's iPad as a web app/PWA at https://corearc.kr/ideastage.
- The developer must be able to deploy updates remotely without reinstalling a PC app for the user. Preserve unsaved work during updates.
- The PC loopback demo is only a development artifact, NOT the delivery target. Do not offer a PC download page as completion of the iPad deployment task.

## Product and delivery

- Generate/revise monochrome 3D meshes; export Rhino 8 .3dm meshes. GLB is internal. Do not imply NURBS/Brep conversion.
- Current demo: loopback PC app with ChatGPT login. Installable iPad PWA remains the delivery goal; standalone iPad OAuth/LiDAR is unvalidated.
- Original Phase 00 and full AI MVP gates remain explicitly BLOCKED until real validation passes.
- Separate real adapters from test doubles. Never label fixtures as AI output or replace failed geometry with a box.
- Do not log credentials or user inputs. Tokens remain in server memory; exclude local identity/SQLite/key files from Git.
- Preserve immutable originals; publish new versions only after validation. Record actual tests, blocked integrations and unperformed manual checks.

## Workspace and input

- Prioritize sketch-, image- and video-led modeling for generation, revision, demos and evaluation. A typical revision marks the change on the model and optionally adds a short text instruction. Keep text-only edits available as a secondary workflow.
- Full-screen canvas, compact translucent controls, one menu; no header or decorative copy.
- Persistent bottom composer. Infer create/revise from model presence; no dimension/rotation/scale UI. Start empty, no automatic fixtures.
- Text, sketch, image/video references and camera input. Voice adds text without audio attachment cards. Video frames are not scan reconstruction.
- Sketch on live 3D. Large thumbnail with corner remove X; no duplicate count label or instruction text.
- Add/delete revisions supported. Selection is contextual; global count/layout requests are not locked to that selection. Explicit API target restrictions remain validated.
- No external GLB/scan import UI. Preserve historical saved versions.

## View and export

- ISO/perspective/two-point and face alignment. Two-point corrects verticals without locking camera/target heights.
- Double-click object frames it and sets orbit center; background double-click pans on target view plane.
- Rhino-style right-button navigation; middle button uses Manipulate View/Pan. Left drag never orbits; preserve touch/sketch gestures.
- Fade distant point grid. Display-only normals/depth stabilization must not modify stored/exported geometry.
- Rhino is mm Z-up; GLB is m Y-up. Validate Rhino archive version 80 and geometry on reread.
- Outward/up export arrow. OS file sharing with download fallback; do not claim external app delivery without evidence.

## Historical paths and evidence

- Legacy browser CAD compiler tessellates only its own convex boxes and four verified planar fixtures. Never generalize convex hull tessellation to arbitrary imported CAD. Derive legacy meshes from the same validated CAD.
- Native ARKit companion is separate; Mac/Xcode and physical-device checks remain unperformed.
- Git push is not Sites deployment or separate open-source candidate publication. Preserve host identity/audience.
- See docs/ADR/002-ipad-delivery.md, docs/COSTS.md and ADR 003-008.
