# IDEATION STUDIO PWA preview

Private full-screen CAD study app. React + TypeScript + Three.js + Vite + rhino3dm WASM.
Local box generation and selected-object revisions work without an external server.
Freeform AI interpretation and shared project synchronization remain unconnected.

```
npm ci
npm run build
npm run preview
npm test
npx playwright test
```

Preview: http://127.0.0.1:4173. Tests use installed Chrome via Playwright.
Production `build` stamps a new release ID, writes version.json and a service worker with
SHA-256 verified static precache assets. The host may augment HTML; the root document
is checked for its application root and this release's exact script/style references.
Never deploy a partial dist directory.

Home-screen installation uses standalone manifest and apple-touch-icon. iPad Safari
requires the user to choose Share > Add to Home Screen; there is no one-click install API.
The initial install guide does not appear in standalone mode. Normal desktop browsers
provide a help button. The host controls HTTPS and authentication, not frontend flags.

Revision intent includes text, fixed camera, snapshot and strokes, attached to each new
immutable version. A candidate is compared to its parent before applying. IndexedDB stores
CAD, GLB and history on this device only. Download CAD before clearing browser storage.
The main canvas has no header, sidebar, or persistent composer. Panels float over it.
Two-point measurement uses model-space coordinates in mm; nearby vertices snap within 16px.
It measures straight distances, not arc lengths. PNG exports show the model view.

The isolated CAD worker creates 1–12 boxes and applies height, rotation, translation or
uniform scale to selected objects. It serializes/reopens valid solid Breps before deriving
GLB from their vertices. Convex tessellation is restricted to compiler-created boxes and the
four vetted convex planar samples, never arbitrary imported curved/concave geometry.
The local engine applies explicit parameters, not the semantics of sketch/text intent.
Each job uses a fresh worker and a 45s timeout; failure does not publish a version.

The public/samples files come from the Phase 00 backend's validated CAD artifacts.
Regenerate from the parent repo using `python scripts/prepare_web_assets.py` after the fixture report.
The code-drawn icon is an initial design, not a finalized company identity.

Private hosting identity: `.openai/hosting.json`. Do not widen sharing to public.
The owner's account can view the initial deployment. The second user's identity and explicit
invitation are required before granting access. No secret is required in the browser bundle.
