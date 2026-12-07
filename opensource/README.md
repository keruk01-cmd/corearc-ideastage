# IDEATION STUDIO — local 3D study models

Create and revise monochrome 3D study meshes from text, sketches and image references.
Export Rhino 8 .3dm meshes; GLB remains internal. Video frames are visual references, not photogrammetry. External model
import is not exposed; models are created inside the app.

This candidate is prepared for an MIT-licensed open-source release and has not been
published separately. Local provider metadata records completed sign-in/inference
requests; complex design quality and physical-device flows remain unverified.

## Run locally

Requires Node.js 24 and a browser with WebGL.

```sh
npm ci
npm run build:local
npm run demo:chatgpt
```

Open http://127.0.0.1:8789 on that same PC. Sign in on the initial screen using
Continue with ChatGPT. Review and authorize plan usage on OpenAI's sign-in page.
The authorization tab closes automatically when permitted; use the bottom composer. No API key is needed for this route.
The selected account must be eligible for ChatGPT plan usage.

Tokens stay in the local server's memory and are never sent to browser JavaScript.
Sign in again after restart or expiry. A stable host ID and registration metadata
are saved outside this source tree in `.local/chatgpt-demo`. No tokens are saved there.
Disconnect clears the local account registration; manage app permissions in ChatGPT
to revoke provider-side authorization. A local demo cap allows 20 attempts, including
failures; ChatGPT account limits apply separately. No automatic inference retries.

## Scope

Supported recipes: box, sphere, cylinder, cone, simple polygon extrusion,
corresponding-section loft and closed lathe. At most 48 objects, 250,000 triangles,
32MB GLB. Unsupported geometry is reported, never silently replaced by a box.
Legacy synthetic sample files are compatibility fixtures, not AI-generated output.
One composer creates when the workspace is empty and revises when a model is present.
No manual dimension entry. One menu groups ISO/perspective/two-point cameras and
pick-face alignment. Sketches overlay the live 3D canvas. The point grid fades at distance.

This is a loopback PC app. Publishing its source does not enable a remote website
to use the local OAuth flow. iPad-only login, LiDAR capture hardware validation,
arbitrary sculpting and precise scan reconstruction are not part of this demo.

## Development

`npm test` runs geometry, API, OAuth and streaming tests with explicit test doubles.
`npm run test:local` runs local browser checks after a build and requires Chrome.
Tests do not prove real OpenAI account eligibility or generation quality.

App code: proposed MIT license in LICENSE. Dependencies retain their own licenses;
install from the lockfile. Do not commit credentials, local databases or user files.
Official integration docs: https://developers.openai.com/siwc/token-sharing-open-source
