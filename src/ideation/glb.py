import json
import struct
import numpy as np
from .errors import StudioError


def write_glb(path, objects):
    """Flat-shaded GLB 2.0 with stable IDs; points are already m/Y-up."""
    blob = bytearray()
    doc = {"asset": {"version": "2.0", "generator": "IDEATION STUDIO Phase 00"},
           "scene": 0, "scenes": [{"nodes": list(range(len(objects)))}],
           "nodes": [], "meshes": [], "bufferViews": [], "accessors": [],
           "materials": [{"pbrMetallicRoughness": {"baseColorFactor": [0.75, 0.75, 0.72, 1], "metallicFactor": 0, "roughnessFactor": 0.85}, "doubleSided": True}]}

    def accessor(array, minimum=False):
        array = np.asarray(array, dtype="<f4")
        idx = len(doc["accessors"])
        doc["bufferViews"].append({"buffer": 0, "byteOffset": len(blob), "byteLength": array.nbytes, "target": 34962})
        acc = {"bufferView": idx, "componentType": 5126, "count": len(array), "type": "VEC3"}
        if minimum:
            acc.update(min=array.min(axis=0).tolist(), max=array.max(axis=0).tolist())
        doc["accessors"].append(acc)
        blob.extend(array.tobytes())
        return idx

    for index, (object_id, name, vertices, faces) in enumerate(objects):
        vertices, faces = np.asarray(vertices), np.asarray(faces, dtype=int)
        if not len(vertices) or not len(faces) or not np.isfinite(vertices).all() or faces.min() < 0 or faces.max() >= len(vertices):
            raise StudioError("INVALID_MESH", "Invalid tessellation")
        positions = vertices[faces].reshape(-1, 3)
        normals = np.cross(vertices[faces[:, 1]]-vertices[faces[:, 0]], vertices[faces[:, 2]]-vertices[faces[:, 0]])
        lengths = np.linalg.norm(normals, axis=1)
        if np.any(lengths < 1e-15):
            raise StudioError("INVALID_MESH", "Degenerate triangles")
        normals = np.repeat(normals / lengths[:, None], 3, axis=0)
        pos, norm = accessor(positions, True), accessor(normals)
        doc["meshes"].append({"primitives": [{"attributes": {"POSITION": pos, "NORMAL": norm}, "mode": 4, "material": 0}]})
        doc["nodes"].append({"mesh": index, "name": name, "extras": {"object_id": object_id}})
    doc["buffers"] = [{"byteLength": len(blob)}]
    header = json.dumps(doc, separators=(",", ":"), allow_nan=False).encode()
    header += b" " * (-len(header) % 4)
    blob += b"\0" * (-len(blob) % 4)
    path.write_bytes(struct.pack("<4sII", b"glTF", 2, 28+len(header)+len(blob)) + struct.pack("<II", len(header), 0x4E4F534A) + header + struct.pack("<II", len(blob), 0x004E4942) + blob)


def read_glb_positions(path):
    data = path.read_bytes()
    magic, version, length = struct.unpack_from("<4sII", data)
    if magic != b"glTF" or version != 2 or length != len(data):
        raise StudioError("INVALID_GLB", "Invalid GLB header")
    size, kind = struct.unpack_from("<II", data, 12)
    if kind != 0x4E4F534A:
        raise StudioError("INVALID_GLB", "Missing JSON chunk")
    doc = json.loads(data[20:20+size])
    binary = data[28+size:]
    result = {}
    for node in doc["nodes"]:
        prim = doc["meshes"][node["mesh"]]["primitives"][0]
        acc = doc["accessors"][prim["attributes"]["POSITION"]]
        view = doc["bufferViews"][acc["bufferView"]]
        result[node["extras"]["object_id"]] = np.frombuffer(binary, dtype="<f4", count=acc["count"]*3, offset=view["byteOffset"]).reshape(-1, 3)
    return result
