from pathlib import Path
import json
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent
source = root / "plugin"
dest = root / "dist" / "ideastage"
dest.mkdir(parents=True, exist_ok=True)
manifest = ".codex-plugin/plugin.json"
files = [manifest, ".mcp.json", "assets/ideastage.png", "skills/ideastage/SKILL.md"]
for full in [True, False]:
    name = "ideastage" if full else "ideastage-links"
    path = dest / (name + ".zip")
    with ZipFile(path, "w", compression=ZIP_DEFLATED) as out:
        for rel in files:
            data = (source / rel).read_bytes()
            if not full:
                if rel == ".mcp.json":
                    continue
                if rel == manifest:
                    meta = json.loads(data)
                    del meta["mcpServers"]
                    meta["name"] = name
                    meta["interface"]["displayName"] = "IDEASTAGE Links"
                    data = json.dumps(meta, ensure_ascii=False).encode()
            out.writestr(rel, data)
    with ZipFile(path) as archive:
        assert archive.testzip() is None
        assert json.loads(archive.read(manifest))["name"] == name
        assert (".mcp.json" in archive.namelist()) == full
        assert archive.read(files[-1]).startswith(b"---")
        if full:
            assert json.loads(archive.read(".mcp.json"))["mcpServers"]["ideastage"]["url"] == "https://corearc.kr/api/ideastage-mcp"
        print("Verified", path.name)
