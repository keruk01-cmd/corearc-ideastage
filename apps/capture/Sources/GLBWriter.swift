import Foundation
import simd

enum GLBWriter {
    enum Failure: Error { case invalidMesh }
    // A single object preserves arbitrary ARKit triangles; no hull or CAD conversion.
    static func encode(meshes: [ScanMesh]) throws -> Data {
        var positions: [Float] = [], indices: [UInt32] = []
        for mesh in meshes {
            let offset = UInt32(positions.count / 3)
            guard mesh.positions.count % 3 == 0, mesh.indices.count % 3 == 0,
                  mesh.indices.allSatisfy({ Int($0) < mesh.positions.count / 3 }) else { throw Failure.invalidMesh }
            positions.append(contentsOf: mesh.positions); indices.append(contentsOf: mesh.indices.map { $0 + offset })
        }
        guard positions.count >= 9, indices.count >= 3, indices.count / 3 <= 250000,
              positions.allSatisfy({ $0.isFinite && abs($0) <= 1000 }) else { throw Failure.invalidMesh }
        var minimum = [Float](repeating: .greatestFiniteMagnitude, count: 3)
        var maximum = [Float](repeating: -.greatestFiniteMagnitude, count: 3)
        for (i,p) in positions.enumerated() { minimum[i%3] = min(minimum[i%3],p); maximum[i%3] = max(maximum[i%3],p) }
        var binary = Data()
        for p in positions { binary.u32(p.bitPattern) }
        let indexOffset = binary.count
        for i in indices { binary.u32(i) }
        let normalOffset = binary.count
        var normals = [SIMD3<Float>](repeating:.zero, count:positions.count/3)
        func point(_ i: Int) -> SIMD3<Float> {
            SIMD3(positions[i*3],positions[i*3+1],positions[i*3+2])
        }
        for k in stride(from:0,to:indices.count,by:3) {
            let a = Int(indices[k]), b = Int(indices[k+1]), c = Int(indices[k+2])
            let normal = simd_cross(point(b)-point(a),point(c)-point(a))
            normals[a] += normal; normals[b] += normal; normals[c] += normal
        }
        for normal in normals {
            let unit = simd_length_squared(normal) > 1e-20 ? simd_normalize(normal) : SIMD3<Float>(0,1,0)
            for value in [unit.x,unit.y,unit.z] { binary.u32(value.bitPattern) }
        }
        let document: [String: Any] = [
            "asset": ["version":"2.0", "generator":"IDEATION LiDAR Capture"], "scene":0,
            "scenes":[["nodes":[0]]], "nodes":[["mesh":0,"name":"LiDAR scan","extras":["object_id":UUID().uuidString]]],
            "meshes":[["primitives":[["attributes":["POSITION":0,"NORMAL":2],"indices":1,"mode":4,"material":0]]]],
            "materials":[["doubleSided":true,"pbrMetallicRoughness":["baseColorFactor":[0.8,0.8,0.8,1],"metallicFactor":0,"roughnessFactor":1]]],
            "buffers":[["byteLength":binary.count]],
            "bufferViews":[["buffer":0,"byteOffset":0,"byteLength":indexOffset],["buffer":0,"byteOffset":indexOffset,"byteLength":normalOffset-indexOffset],["buffer":0,"byteOffset":normalOffset,"byteLength":binary.count-normalOffset]],
            "accessors":[["bufferView":0,"componentType":5126,"count":positions.count/3,"type":"VEC3","min":minimum,"max":maximum],["bufferView":1,"componentType":5125,"count":indices.count,"type":"SCALAR"],["bufferView":2,"componentType":5126,"count":positions.count/3,"type":"VEC3"]]
        ]
        var json = try JSONSerialization.data(withJSONObject: document, options: [.sortedKeys])
        while json.count % 4 != 0 { json.append(32) }
        let length = 28 + json.count + binary.count
        guard length <= 32 * 1024 * 1024 else { throw Failure.invalidMesh }
        var result = Data(); result.u32(0x46546c67); result.u32(2); result.u32(UInt32(length))
        result.u32(UInt32(json.count)); result.u32(0x4e4f534a); result.append(json)
        result.u32(UInt32(binary.count)); result.u32(0x004e4942); result.append(binary)
        return result
    }
}
private extension Data {
    mutating func u32(_ value: UInt32) { var little = value.littleEndian; Swift.withUnsafeBytes(of: &little) { append(contentsOf: $0) } }
}
