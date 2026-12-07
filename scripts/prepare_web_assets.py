"""Publish only validated, deterministic POC samples and code-drawn app icons."""
import json
from pathlib import Path
import shutil
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "apps/web/public"
report = json.loads((ROOT / "docs/TEST_REPORTS/phase00-fixtures.json").read_text())
names = {
    "F01-box": ("첫 번째 매스", "기본 볼륨", "12 × 12 × 4 m"),
    "F02-rotated-masses": ("엇갈린 세 개의 층", "회전 매스 스터디", "각 층 15° 회전"),
    "F04-sloped-prism": ("빛을 향한 지붕", "경사 지붕 스터디", "지붕 높이 4–6 m"),
    "F08-scale-and-move": ("떠 있는 볼륨", "스케일 스터디", "2배 크기 · 1.5 m 상승"),
}
catalog = []
for row in report["fixtures"]:
    if row["status"] != "PASS":
        continue
    source = ROOT / row["path"]
    name = row["fixture"]
    target = PUBLIC / "samples" / name
    target.mkdir(parents=True, exist_ok=True)
    for file in ("model.3dm", "model.glb", "manifest.json"):
        shutil.copyfile(source / file, target / file)
    manifest = json.loads((target / "manifest.json").read_text())
    title, description, caption = names[name]
    catalog.append({"id": name, "title": title, "description": description, "caption": caption,
                    "objectCount": len(manifest["objects"]), "glb": f"/samples/{name}/model.glb",
                    "cad": f"/samples/{name}/model.3dm", "manifest": f"/samples/{name}/manifest.json",
                    "provenance": "검증용 CAD 샘플 · AI 생성 아님"})
(PUBLIC / "samples.json").write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8")
icons = PUBLIC / "icons"
icons.mkdir(exist_ok=True)
for name, size in [("apple-touch-icon.png",180),("icon-192.png",192),("icon-512.png",512),("icon-maskable.png",512)]:
    image = Image.new("RGB", (1024,1024), "#181c19")
    draw = ImageDraw.Draw(image)
    # Keep all artwork in maskable safe region. OS supplies rounded outer mask.
    scale = 2
    def line(points, width=17):
        draw.line([(int(x*scale),int(y*scale)) for x,y in points], fill="#d7f58b", width=width*scale, joint="curve")
    line([(145,307),(145,195),(256,133),(367,195),(367,307),(256,371),(145,307)])
    line([(145,195),(256,260),(367,195)])
    line([(256,260),(256,371)])
    line([(201,164),(312,227),(312,338)],14)
    image.resize((size,size),Image.Resampling.LANCZOS).save(icons / name)
print(f"Prepared {len(catalog)} verified samples and 4 icons")
