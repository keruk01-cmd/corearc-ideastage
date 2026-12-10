export type Sample = { id: string; title: string; description: string; caption: string; objectCount: number; glb: string; cad: string; manifest: string; provenance: string };
export type Point = { x: number; y: number; pressure: number };
export type Stroke = { color: string; points: Point[] };
export type CameraState = { position: number[]; target: number[]; mode: string; zoom: number; up?: number[]; fov?:number; orthoHeight?: number };
export type SketchView={strokes:Stroke[];camera?:CameraState;aspect?:number;snapshot?:string};
export type ConversationTurn={request:string;question?:string;result?:string};
export type Note = { exchanges?:ConversationTurn[]; views?:SketchView[]; stylePreset?:string; text: string; strokes: Stroke[]; camera?: CameraState; aspect?: number; snapshot?: string; updatedAt: string; assets?:import('./media').InputAsset[] };
export type ViewMode = 'iso' | 'perspective' | 'two-point' | 'surface' | 'top' | 'front';
export type ViewerHandle = { orbit:(dx:number,dy:number)=>void;orient:(direction:number[])=>void; fit: () => void; capture: (compact?:boolean) => string; camera: () => CameraState; restore: (camera: CameraState) => void };
