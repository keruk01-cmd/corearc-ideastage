import SwiftUI
import ARKit
import SceneKit

@main struct CaptureApp: App {
    var body: some Scene { WindowGroup { CaptureScreen() } }
}

struct CaptureScreen: View {
    @StateObject private var scanner = Scanner()
    @State private var sharing = false
    var body: some View {
        ZStack(alignment: .bottom) {
            ScannerView(scanner: scanner).ignoresSafeArea()
            VStack(spacing: 12) {
                Text(scanner.message).font(.callout).multilineTextAlignment(.center)
                HStack {
                    Button("새 촬영") { scanner.start() }.disabled(!scanner.supported)
                    Button("촬영 완료") { scanner.finish() }.disabled(!scanner.running)
                    Button("GLB 저장") { scanner.export(); sharing = scanner.file != nil }.disabled(scanner.running || scanner.triangleCount == 0)
                }.buttonStyle(.borderedProminent)
                Text("모형 주변을 천천히 이동하세요. 주변 테이블도 함께 수집될 수 있습니다.").font(.caption)
            }.padding().background(.regularMaterial).clipShape(RoundedRectangle(cornerRadius: 16)).padding()
        }
        .sheet(isPresented: $sharing) { if let file = scanner.file { ShareFile(file: file) } }
        .onDisappear { scanner.finish() }
    }
}

struct ScannerView: UIViewRepresentable {
    let scanner: Scanner
    func makeUIView(context: Context) -> ARSCNView { scanner.view }
    func updateUIView(_ view: ARSCNView, context: Context) {}
}
struct ShareFile: UIViewControllerRepresentable {
    let file: URL
    func makeUIViewController(context: Context) -> UIActivityViewController { UIActivityViewController(activityItems: [file], applicationActivities: nil) }
    func updateUIViewController(_ controller: UIActivityViewController, context: Context) {}
}

struct ScanMesh {
    var positions: [Float]
    var indices: [UInt32]
}

final class Scanner: NSObject, ObservableObject, ARSessionDelegate {
    let view = ARSCNView(frame: .zero)
    let supported = ARWorldTrackingConfiguration.supportsSceneReconstruction(.mesh)
    @Published var message = "LiDAR 촬영 준비"
    @Published var running = false
    @Published var triangleCount = 0
    @Published var file: URL?
    private var meshes: [UUID: ScanMesh] = [:]
    private var nodes: [UUID: SCNNode] = [:]
    override init() {
        super.init()
        view.session.delegate = self
        view.session.delegateQueue = .main
        view.automaticallyUpdatesLighting = true
        if !supported { message = "LiDAR 메시 촬영을 지원하지 않는 기기입니다. PWA에서 사진·영상을 첨부하세요." }
    }
    func start() {
        guard supported else { return }
        meshes.removeAll(); nodes.values.forEach { $0.removeFromParentNode() }; nodes.removeAll()
        triangleCount = 0; file = nil
        let config = ARWorldTrackingConfiguration()
        config.sceneReconstruction = .mesh
        view.session.run(config, options: [.resetTracking, .removeExistingAnchors])
        running = true; message = "촬영 중 · 작은 세부와 보이지 않는 면은 누락될 수 있습니다."
    }
    func finish() { view.session.pause(); running = false; if triangleCount > 0 { message = "촬영 완료 · \(triangleCount)개 삼각형. GLB를 Files에 저장한 뒤 PWA에서 가져오세요." } }
    func session(_ session: ARSession, didAdd anchors: [ARAnchor]) { update(anchors) }
    func session(_ session: ARSession, didUpdate anchors: [ARAnchor]) { update(anchors) }
    func session(_ session: ARSession, didRemove anchors: [ARAnchor]) {
        for a in anchors { meshes.removeValue(forKey: a.identifier); nodes.removeValue(forKey: a.identifier)?.removeFromParentNode() }
        triangleCount = meshes.values.reduce(0) { $0 + $1.indices.count / 3 }
    }
    func session(_ session: ARSession, didFailWithError error: Error) { finish(); message = "촬영을 계속할 수 없습니다. 카메라 권한과 주변 밝기를 확인하고 새 촬영을 시작하세요." }
    func sessionWasInterrupted(_ session: ARSession) { finish(); message = "촬영이 중단되었습니다. 수집된 메시를 저장하거나 새로 촬영하세요." }
    private func update(_ anchors: [ARAnchor]) {
        guard running else { return }
        for anchor in anchors.compactMap({ $0 as? ARMeshAnchor }) {
            let geometry = anchor.geometry, vertices = geometry.vertices, faces = geometry.faces
            guard faces.indexCountPerPrimitive == 3, faces.bytesPerIndex == 2 || faces.bytesPerIndex == 4 else { continue }
            let old = meshes[anchor.identifier]?.indices.count ?? 0
            if triangleCount - old / 3 + faces.count > 250000 { finish(); message = "250,000개 삼각형 한도에 도달했습니다. 현재 결과를 저장하세요."; return }
            var positions: [Float] = []; positions.reserveCapacity(vertices.count * 3)
            for i in 0..<vertices.count {
                let p = vertices.buffer.contents().advanced(by: vertices.offset + vertices.stride * i).assumingMemoryBound(to: Float.self)
                let world = anchor.transform * SIMD4<Float>(p[0], p[1], p[2], 1)
                positions.append(contentsOf: [world.x, world.y, world.z])
            }
            var indices: [UInt32] = []; indices.reserveCapacity(faces.count * 3)
            for i in 0..<(faces.count * 3) {
                let p = faces.buffer.contents().advanced(by: i * faces.bytesPerIndex)
                indices.append(faces.bytesPerIndex == 4 ? p.load(as: UInt32.self) : UInt32(p.load(as: UInt16.self)))
            }
            guard positions.allSatisfy({ $0.isFinite && abs($0) <= 1000 }), indices.allSatisfy({ Int($0) < vertices.count }) else { finish(); message = "유효하지 않은 센서 데이터입니다. 새로 촬영하세요."; return }
            meshes[anchor.identifier] = ScanMesh(positions: positions, indices: indices)
            let points = stride(from: 0, to: positions.count, by: 3).map { SCNVector3(positions[$0], positions[$0+1], positions[$0+2]) }
            let source = SCNGeometrySource(vertices: points)
            let indexData = indices.withUnsafeBytes { Data($0) }
            let element = SCNGeometryElement(data: indexData, primitiveType: .triangles, primitiveCount: faces.count, bytesPerIndex: 4)
            let preview = SCNGeometry(sources: [source], elements: [element])
            let material = SCNMaterial(); material.diffuse.contents = UIColor(white: 0.82, alpha: 0.85); material.isDoubleSided = true
            preview.materials = [material]
            let node = nodes[anchor.identifier] ?? SCNNode(); node.geometry = preview
            if nodes[anchor.identifier] == nil { view.scene.rootNode.addChildNode(node); nodes[anchor.identifier] = node }
            triangleCount = meshes.values.reduce(0) { $0 + $1.indices.count / 3 }
        }
    }
    func export() {
        do {
            let data = try GLBWriter.encode(meshes: Array(meshes.values))
            let name = "Ideation-Scan-\(UUID().uuidString).glb"
            let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
            try data.write(to: url, options: .atomic); file = url
        } catch { file = nil; message = "GLB 파일 저장에 실패했습니다. 촬영 데이터를 유지합니다." }
    }
}
