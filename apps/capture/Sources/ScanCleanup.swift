import Foundation
import simd

enum ScanCleanup {
    struct Region {
        let center: SIMD3<Float>
        let radius: Float
        func contains(_ point: SIMD3<Float>) -> Bool { simd_distance_squared(center, point) <= radius * radius }
    }

    // Coordinates are world metres. Keep a separate result so the sensor mesh can also be exported.
    static func process(_ meshes: [ScanMesh], region: Region?) throws -> ScanMesh {
        var cells: [SIMD3<Int32>: UInt32] = [:]
        var points: [SIMD3<Float>] = []
        var triangles: [SIMD3<UInt32>] = []
        var faces = Set<SIMD3<UInt32>>()
        func weld(_ p: SIMD3<Float>) -> UInt32 {
            let q = SIMD3(Int32((p.x * 1000).rounded()), Int32((p.y * 1000).rounded()), Int32((p.z * 1000).rounded()))
            if let index = cells[q] { return index }
            let index = UInt32(points.count)
            cells[q] = index
            points.append(p)
            return index
        }
        for mesh in meshes {
            func point(_ index: UInt32) -> SIMD3<Float> {
                let i = Int(index) * 3
                return SIMD3(mesh.positions[i],mesh.positions[i+1],mesh.positions[i+2])
            }
            for k in stride(from: 0, to: mesh.indices.count, by: 3) {
                let a = point(mesh.indices[k]), b = point(mesh.indices[k+1]), c = point(mesh.indices[k+2])
                if let region = region, !(region.contains(a) && region.contains(b) && region.contains(c)) { continue }
                let i = weld(a), j = weld(b), l = weld(c)
                guard i != j, j != l, l != i,
                      simd_length_squared(simd_cross(points[Int(j)]-points[Int(i)], points[Int(l)]-points[Int(i)])) > 1e-16 else { continue }
                let sorted = [i,j,l].sorted()
                if faces.insert(SIMD3(sorted[0],sorted[1],sorted[2])).inserted { triangles.append(SIMD3(i,j,l)) }
            }
        }
        guard !triangles.isEmpty else { throw GLBWriter.Failure.invalidMesh }
        var normals: [SIMD2<UInt32>: SIMD3<Float>] = [:]
        var counts: [SIMD2<UInt32>: Int] = [:]
        var pinned = Set<UInt32>()
        for t in triangles {
            let a = points[Int(t.x)], b = points[Int(t.y)], c = points[Int(t.z)]
            let n = simd_normalize(simd_cross(b-a,c-a))
            for (i,j) in [(t.x,t.y),(t.y,t.z),(t.z,t.x)] {
                let edge = SIMD2(min(i,j),max(i,j))
                if let first = normals[edge], simd_dot(first,n) < 0.82 {
                    pinned.insert(i); pinned.insert(j)
                }
                normals[edge] = normals[edge] ?? n
                counts[edge,default:0] += 1
            }
        }
        var sums = [SIMD3<Float>](repeating:.zero,count:points.count)
        var neighbours = [Int](repeating:0,count:points.count)
        for (edge,count) in counts {
            if count != 2 { pinned.insert(edge.x); pinned.insert(edge.y) }
            let i = Int(edge.x), j = Int(edge.y)
            sums[i] += points[j]; sums[j] += points[i]
            neighbours[i] += 1; neighbours[j] += 1
        }
        var result = ScanMesh(positions:[], indices:[])
        var compact: [UInt32:UInt32] = [:]
        for t in triangles {
            for i in [t.x,t.y,t.z] {
                if let known = compact[i] { result.indices.append(known); continue }
                let k = Int(i)
                var p = points[k]
                if !pinned.contains(i), neighbours[k] > 0 {
                    let delta = (sums[k] / Float(neighbours[k]) - p) * 0.25
                    p += delta * min(1, 0.001 / max(simd_length(delta),0.000001))
                }
                let id = UInt32(result.positions.count/3)
                compact[i] = id; result.positions.append(contentsOf:[p.x,p.y,p.z]); result.indices.append(id)
            }
        }
        return result
    }
}
