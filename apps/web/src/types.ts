export type Sample = { id: string; title: string; description: string; caption: string; objectCount: number; glb: string; cad: string; manifest: string; provenance: string };
export type Point = { x: number; y: number; pressure: number };
export type Stroke = { color: string; points: Point[] };
export type CameraState = { position: number[]; target: number[]; mode: string; zoom: number };
export type Note = { text: string; strokes: Stroke[]; camera?: CameraState; aspect?: number; snapshot?: string; updatedAt: string };
export type ViewMode = 'iso' | 'perspective' | 'top' | 'front';
export type ViewerHandle = { fit: () => void; capture: () => string; camera: () => CameraState; restore: (camera: CameraState) => void };
