---
name: ideastage
description: Use when a user requests an IDEASTAGE review of a Rhino 3DM, including after creating or revising a model from a reference photo or sketch.
---

# Review a Rhino model with IDEASTAGE

Use the viewer for a requested model review. ChatGPT prepares the model when it has the necessary file tools. IDEASTAGE displays a completed file. Answer conceptual questions without calling the viewer.

1. Check the user's intended file and scope. Both tools transmit the complete model to IDEASTAGE. The file-reference tool can keep an encrypted server copy indefinitely, even after chat deletion. Respect local-only requests and requests to avoid transmission or storage. If authorization is unclear, explain the data handling and ask before sending a model. Do not send a reference image, chat history, unrelated files or credentials.
2. When preparing a model from a sketch or photo, use the reference for modeling only. Check the finished 3DM for native NURBS surfaces or Brep polysurfaces. Preserve trims and materials. Keep the original when making revisions. Do not substitute a mesh, screenshot or placeholder.
3. To reopen a model, use the exact existing original. If the original is unavailable or the intended version is ambiguous, ask for the missing file or clarification. Do not regenerate it unless requested.
4. For an authorized review, call `review_file` with the actual file reference in the same reply as the completed file. If no file reference is available for a small model, compute standard Base64 and SHA-256 from the same complete binary using code for `review_3dm_bytes`. Never invent a URL, file ID, digest or encoded bytes.
5. If a reference expires, retry at most once with a refreshed reference for the same file or verified bytes when authorized. Respect any declined action. On failure, retain the original and explain the limitation. Do not claim the viewer opened or a file was received without evidence.
6. Provide the model summary and original 3DM alongside the viewer when available. Sketches and share links require user action in the viewer. Do not share a link with others or opt into the optional sketch study on the user's behalf.
