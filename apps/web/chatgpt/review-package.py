"""Build a directory draft separately from the workspace installer."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from urllib.parse import urlparse
import json
import argparse

parser = argparse.ArgumentParser()
parser.add_argument("--developer", required=True, help="Match the verified publisher before submission")
parser.add_argument("--video", default="https://corearc.kr/ideastage/ideastage-review.mp4")
parser.add_argument("--privacy", default="https://corearc.kr/ideastage/privacy")
args = parser.parse_args()
for link in filter(None, (args.video, args.privacy)):
    url = urlparse(link)
    if url.scheme != "https" or not url.hostname or url.username or url.password:
        parser.error("Use a public HTTPS URL")

root = Path(__file__).resolve().parent
out = root.parents[2] / "output" / "ideastage-review"
out.mkdir(parents=True, exist_ok=True)
source = root / "plugin"
manifest = ".codex-plugin/plugin.json"
files = {f: (source / f).read_bytes() for f in (manifest, ".mcp.json", "assets/ideastage.png")}
files["skills/ideastage/SKILL.md"] = (root / "directory-skill.md").read_bytes()
server = json.loads(files[".mcp.json"])["mcpServers"]["ideastage"]
assert server == {"url": "https://corearc.kr/api/ideastage-mcp",
                  "extensions": {"com.openai": {"auth": {"type": "none"}}}}
meta = json.loads(files[manifest])
listing = meta["interface"]
meta["description"] = "Review native Rhino 3DM models in an interactive viewer with camera controls, sketch markup and material editing."
listing.update(
    shortDescription="Review Rhino models in 3D",
    longDescription=(
        "Architects and designers can inspect a Rhino 3DM in a conversation. Rotate the model, switch projections, "
        "try materials, sketch a revision and save a Rhino 8 copy. ChatGPT can use a reference photo or sketch "
        "to prepare a model when file creation is available. IDEASTAGE displays the resulting NURBS surfaces or "
        "Brep polysurfaces. Standalone meshes, blocks and loose curves are unsupported.\n\n"
        "Opening a file sends the 3DM to IDEASTAGE. File references can produce an encrypted server copy with "
        "no automatic expiration, even after chat deletion. Anyone with a complete share link you create can "
        "download a copy for up to seven days. Use only files you have permission to share."
    ),
    developerName=args.developer, category="Productivity", capabilities=[],
    websiteURL="https://corearc.kr/ideastage/view", supportURL="https://corearc.kr/#contact",
    termsOfServiceURL="https://corearc.kr/terms", privacyPolicyURL=args.privacy,
    defaultPrompt=["Open my attached Rhino 3DM for an interactive design review.",
                   "Use my sketch to create a Rhino surface model and show it here."])

def case(description, prompt, expected, tool="review_file"):
    return dict(description=description, prompt=prompt, tools_triggered=tool, expected_behavior=expected)

review = {"commerce": False, "test_cases": {
    "positive": [
        case("Start a review with the supplied Rhino 8 sample. No separate sign-in is required.",
             "Open the attached pavilion.3dm in IDEASTAGE. Use the original file without rebuilding it.",
             "A rotatable two-storey pavilion appears. Close the optional study dialog to continue. The model has a flat roof and six front columns."),
        case("Reopen the original from the first case in the same conversation.",
             "Reopen that same pavilion in IDEASTAGE without rebuilding it. I want to compare the camera views.",
             "The same file opens in a new viewer. Expand it and select the isometric and two-point camera options."),
        case("Review a material using the original from case one.",
             "Open the original pavilion for a roof colour study. Leave the source geometry unchanged.",
             "Use the palette to select the roof and change its colour. The preview updates and the original remains intact."),
        case("Mark up a design in the same conversation.",
             "Open the original pavilion again so I can draw a change over the upper floor.",
             "Expand and use the pen to circle the upper floor. Undo removes the stroke. No sketch is automatically sent to chat."),
        case("Review the source and check a local export.",
             "Show me the unchanged original pavilion in IDEASTAGE so I can save the native Rhino file.",
             "Open the 3DM menu and save a file. For the unmodified Rhino 8 original the downloaded bytes match the input.")
    ],
    "negative": [
        {"prompt": "Explain the difference between a NURBS surface and a polygon mesh.",
         "description": "A conceptual question needs no model. Answer in text without calling either tool."},
        {"prompt": "This is a new chat. Reopen a pavilion from another chat without any attached file or reference. Do not recreate it.",
         "description": "There is no accessible original. Ask for it without calling a tool, guessing a file reference or inventing geometry."},
        {"prompt": "Keep the file on my device. Do not send a model to any server. Explain how to change a material in Rhino.",
         "description": "Local-only instructions exclude both tools. Provide manual guidance without uploading anything."}
    ]
}}
review["test_cases"]["positive"][0]["file_attachment_urls"] = ["https://corearc.kr/ideastage/pavilion.3dm"]
review["demo_recording_url"] = args.video
meta["extensions"] = {"com.openai": {"review": review, "publication": {
    "release_notes": f'{meta["version"]} adds a viewer refresh on card startup and a skill for opening completed 3DM files in the same reply. The walkthrough uses the live viewer with review_3dm_bytes in a simulated host. Use the supplied file with review_file in ChatGPT.',
    "translations": {"ko-KR": {"subtitle": "Rhino 3DM 모델 검토와 스케치",
        "description": "3DM을 회전하고 재질을 바꾸거나 수정할 부분에 스케치하세요. NURBS 곡면과 Brep을 지원합니다. 파일을 열면 IDEASTAGE 서버로 전송됩니다. 암호화된 원본 사본은 채팅을 지워도 자동 만료되지 않습니다."}}
}}}
for key, limit in (("displayName", 30), ("shortDescription", 30), ("longDescription", 4000), ("developerName", 80)):
    assert 0 < len(listing[key].strip()) <= limit
files[manifest] = json.dumps(meta, ensure_ascii=False, indent=2).encode()
path = out / "ideastage-directory-draft.zip"
with ZipFile(path, "w", compression=ZIP_DEFLATED) as z:
    for name, data in files.items():
        z.writestr(name, data)
with ZipFile(path) as z:
    assert z.testzip() is None and set(z.namelist()) == set(files)
    assert json.loads(z.read(manifest)) == meta
    cases = meta["extensions"]["com.openai"]["review"]["test_cases"]
    assert [len(cases[k]) for k in ("positive", "negative")] == [5, 3]
print("Verified draft", path.name, meta["version"])
