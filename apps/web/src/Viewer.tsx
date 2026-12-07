import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { CameraState, Sample, ViewerHandle, ViewMode } from './types';

type Props = { sample: Sample; mode: ViewMode; grid: boolean; human: boolean; wire: boolean; locked: boolean; measuring?:boolean; target?:string; onSelect?:(id:string)=>void; onReady: () => void; onError: (message: string) => void };
type SceneState = { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera | THREE.OrthographicCamera; controls: OrbitControls; model?: THREE.Group; grid: THREE.Points; human: THREE.Group; bounds: THREE.Box3; render: () => void; setMode: (mode: ViewMode, fit?: boolean) => void; fit: () => void };

function dispose(group: THREE.Object3D) {
  group.traverse(object => { const mesh = object as THREE.Mesh; mesh.geometry?.dispose(); if (mesh.material) (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach(m => m.dispose()); });
}

function humanFigure() {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: '#566151', roughness: 1 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 8), material); head.position.y = 1.63; group.add(head);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.17, .13, .55, 8), material); body.position.y = 1.21; group.add(body);
  for (const x of [-.09, .09]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(.065, .05, .9, 8), material); leg.position.set(x,.45,0); group.add(leg); }
  for (const x of [-.22, .22]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(.045,.04,.6,8),material); arm.position.set(x,1.1,0); arm.rotation.z = x < 0 ? -.12 : .12; group.add(arm); }
  return group;
}

export default forwardRef<ViewerHandle, Props>(function Viewer(props, ref) {
  const host = useRef<HTMLDivElement>(null);
  const state = useRef<SceneState | null>(null);
  const propsRef = useRef(props); propsRef.current = props;
  const [spacing, setSpacing] = useState(1);
  const [loading, setLoading] = useState(true);
  const [measurement,setMeasurement]=useState('');
  const measurementGroup=useRef(new THREE.Group());const measurementPoints=useRef<THREE.Vector3[]>([]);
  const clearMeasurement=()=>{dispose(measurementGroup.current);measurementGroup.current.clear();measurementPoints.current=[];setMeasurement('');state.current?.render();};
  useImperativeHandle(ref, () => ({
    fit: () => state.current?.fit(),
    capture: () => { state.current?.render(); return state.current?.renderer.domElement.toDataURL('image/png') || ''; },
    camera: () => { const s = state.current!; return { position: s.camera.position.toArray(), target: s.controls.target.toArray(), mode: propsRef.current.mode, zoom: s.camera.zoom }; },
    restore: (c: CameraState) => { const s = state.current; if (!s) return; s.setMode(c.mode as ViewMode); s.camera.position.fromArray(c.position); s.controls.target.fromArray(c.target); s.camera.zoom = c.zoom; s.camera.updateProjectionMatrix(); s.controls.update(); s.render(); }
  }), []);

  useEffect(() => {
    const element = host.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true }); }
    catch { propsRef.current.onError('이 기기에서 3D 화면을 시작하지 못했습니다. Safari를 다시 열어 주세요.'); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor('#f2f4ef');
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    element.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.add(measurementGroup.current);
    scene.add(new THREE.HemisphereLight('#ffffff', '#85917b', 2.7));
    const sun = new THREE.DirectionalLight('#ffffff', 3.2); sun.position.set(-15,30,20); scene.add(sun);
    const camera = new THREE.PerspectiveCamera(38,1,.01,10000);
    const controls = new OrbitControls(camera,renderer.domElement);
    controls.enableDamping = false; controls.maxDistance = 1200; controls.minDistance = .2;
    const dotGrid = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: '#8e9887', size: 1.7, sizeAttenuation: false, transparent: true, opacity: .55 }));
    dotGrid.frustumCulled = false; scene.add(dotGrid);
    const human = humanFigure(); scene.add(human);
    let currentSpacing = 0;
    let disposed = false;
    const s: SceneState = { renderer,scene,camera,controls,grid:dotGrid,human,bounds:new THREE.Box3(new THREE.Vector3(0,0,-12),new THREE.Vector3(12,12,0)),
      render: () => {
        if (disposed) return;
        const distance = s.camera.position.distanceTo(s.controls.target);
        const visibleHeight = s.camera instanceof THREE.OrthographicCamera ? (s.camera.top-s.camera.bottom)/s.camera.zoom : 2*distance*Math.tan(THREE.MathUtils.degToRad(s.camera.fov)/2);
        const target = visibleHeight/Math.max(element.clientHeight,1)*38;
        const next = Math.pow(10,Math.round(Math.log10(Math.max(target,.001))));
        if (next !== currentSpacing) {
          currentSpacing = next; setSpacing(next);
          const points: number[] = [];
          for (let x=-70; x<=70; x++) for (let z=-70; z<=70; z++) points.push(x*next, -.025,z*next);
          dotGrid.geometry.dispose(); dotGrid.geometry = new THREE.BufferGeometry(); dotGrid.geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
        }
        dotGrid.position.set(Math.floor(s.controls.target.x/currentSpacing)*currentSpacing,0,Math.floor(s.controls.target.z/currentSpacing)*currentSpacing);
        renderer.render(scene,s.camera);
      },
      fit: () => {
        const center = s.bounds.getCenter(new THREE.Vector3());
        const size = s.bounds.getSize(new THREE.Vector3()); const radius = Math.max(size.length()*.5,1);
        const mode = propsRef.current.mode;
        const direction = mode === 'top' ? new THREE.Vector3(0,1,.0001) : mode === 'front' ? new THREE.Vector3(0,.0001,1) : new THREE.Vector3(1,.8,1);
        const aspect = Math.max(element.clientWidth / Math.max(element.clientHeight,1),.2);
        const distance = radius / Math.sin(THREE.MathUtils.degToRad(38)/2) * Math.max(1,1/aspect) * 1.12;
        s.controls.target.copy(center); s.camera.position.copy(center).add(direction.normalize().multiplyScalar(distance));
        s.camera.zoom = 1;
        if (s.camera instanceof THREE.OrthographicCamera) { const half=radius*1.25*Math.max(1,1/aspect); s.camera.top=half; s.camera.bottom=-half; s.camera.left=-half*aspect; s.camera.right=half*aspect; }
        s.camera.updateProjectionMatrix(); s.controls.update(); s.render();
      },
      setMode: (mode,fit=true) => {
        const pos=s.camera.position.clone(),target=s.controls.target.clone();
        const aspect=element.clientWidth/Math.max(element.clientHeight,1);
        s.controls.dispose();
        s.camera=mode==='perspective' ? new THREE.PerspectiveCamera(38,aspect,.01,10000) : new THREE.OrthographicCamera(-20*aspect,20*aspect,20,-20,.01,10000);
        s.camera.position.copy(pos); s.camera.up.set(0,1,0);
        s.controls=new OrbitControls(s.camera,renderer.domElement); s.controls.target.copy(target);
        s.controls.enableRotate=mode!=='top' && mode!=='front'; s.controls.enabled=!propsRef.current.locked;
        s.controls.minDistance=.2; s.controls.maxDistance=1200; s.controls.minZoom=.1; s.controls.maxZoom=100;
        s.controls.addEventListener('change',s.render); if(fit) s.fit();
      }
    };
    state.current=s; s.setMode(propsRef.current.mode);
    const resize=new ResizeObserver(() => { const w=element.clientWidth,h=element.clientHeight; if(!w||!h)return; renderer.setSize(w,h); if(s.camera instanceof THREE.PerspectiveCamera)s.camera.aspect=w/h; else {s.camera.left=-s.camera.top*w/h;s.camera.right=s.camera.top*w/h;} s.camera.updateProjectionMatrix();s.render(); });
    resize.observe(element);
    const lost=(event: Event)=>{event.preventDefault();propsRef.current.onError('3D 화면 연결이 끊겼습니다. 다시 불러오기를 눌러 주세요.');};
    renderer.domElement.addEventListener('webglcontextlost',lost);
    let down={x:0,y:0};
    const pointerDown=(e:PointerEvent)=>{down={x:e.clientX,y:e.clientY};};
    const pick=(e:PointerEvent)=>{
      if(!s.model||Math.hypot(e.clientX-down.x,e.clientY-down.y)>6||propsRef.current.locked&&!propsRef.current.measuring)return;
      const rect=renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),s.camera);
      const hit=ray.intersectObject(s.model,true).find(h=>h.object instanceof THREE.Mesh);if(!hit)return;
      let object:THREE.Object3D|null=hit.object;while(object&&!object.userData.object_id)object=object.parent;
      if(!propsRef.current.measuring){if(object)propsRef.current.onSelect?.(object.userData.object_id);return;}
      let point=hit.point.clone(),snap=false,nearest=16;
      const mesh=hit.object as THREE.Mesh;const positions=mesh.geometry.getAttribute('position');
      for(let i=0;i<positions.count;i++){const candidate=new THREE.Vector3().fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld),screen=candidate.clone().project(s.camera);const px=rect.left+(screen.x+1)*rect.width/2,py=rect.top+(1-screen.y)*rect.height/2;const distance=Math.hypot(px-e.clientX,py-e.clientY);if(distance<nearest){nearest=distance;point=candidate;snap=true;}}
      if(measurementPoints.current.length===2)clearMeasurement();measurementPoints.current.push(point);
      const radius=Math.max(s.bounds.getSize(new THREE.Vector3()).length()*.004,.025);const dot=new THREE.Mesh(new THREE.SphereGeometry(radius,12,8),new THREE.MeshBasicMaterial({color:'#d56731',depthTest:false}));dot.position.copy(point);dot.renderOrder=10;measurementGroup.current.add(dot);
      if(measurementPoints.current.length===2){const [a,b]=measurementPoints.current;const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([a,b]),new THREE.LineBasicMaterial({color:'#bd5827',depthTest:false}));line.renderOrder=10;measurementGroup.current.add(line);setMeasurement(`${(a.distanceTo(b)*1000).toLocaleString('ko-KR',{maximumFractionDigits:1})} mm · 직선 거리`);}else setMeasurement(snap?'꼭짓점 선택 · 두 번째 점을 선택하세요':'표면점 선택 · 두 번째 점을 선택하세요');s.render();
    };
    renderer.domElement.addEventListener('pointerdown',pointerDown);renderer.domElement.addEventListener('pointerup',pick);
    return ()=>{disposed=true;resize.disconnect();s.controls.dispose();renderer.domElement.removeEventListener('webglcontextlost',lost);renderer.domElement.removeEventListener('pointerdown',pointerDown);renderer.domElement.removeEventListener('pointerup',pick);dispose(scene);renderer.dispose();renderer.domElement.remove();state.current=null;};
  },[]);

  useEffect(()=>{
    const s=state.current;if(!s)return;let cancelled=false;setLoading(true);clearMeasurement();
    new GLTFLoader().load(props.sample.glb,gltf=>{
      if(cancelled){dispose(gltf.scene);return;}
      const previous=s.model;
      gltf.scene.traverse(object=>{if(object instanceof THREE.Mesh){object.material=new THREE.MeshStandardMaterial({color:'#e4e8dd',roughness:.86,metalness:0,wireframe:propsRef.current.wire});const edge=new THREE.LineSegments(new THREE.EdgesGeometry(object.geometry,25),new THREE.LineBasicMaterial({color:'#838d79',transparent:true,opacity:.55}));object.add(edge);}});
      s.model=gltf.scene;s.scene.add(gltf.scene);s.bounds.setFromObject(gltf.scene);
      if(previous){s.scene.remove(previous);dispose(previous);}
      s.fit();setLoading(false);propsRef.current.onReady();
    },undefined,()=>{if(!cancelled){setLoading(false);propsRef.current.onError('모델을 불러오지 못했습니다. 연결을 확인하고 다시 시도해 주세요.');}});
    return ()=>{cancelled=true;};
  },[props.sample.glb]);
  useEffect(()=>{state.current?.setMode(props.mode);},[props.mode]);
  useEffect(()=>{clearMeasurement();},[props.measuring]);
  useEffect(()=>{const s=state.current;if(!s)return;s.model?.traverse(o=>{if(o instanceof THREE.Mesh&&o.material instanceof THREE.MeshStandardMaterial){let node:THREE.Object3D|null=o;while(node&&!node.userData.object_id)node=node.parent;const selected=props.target&&props.target!=='all'&&node?.userData.object_id===props.target;o.material.color.set(selected?'#c7dfaf':'#e4e8dd');}});s.render();},[props.target,loading]);
  useEffect(()=>{const s=state.current;if(!s)return;s.grid.visible=props.grid;s.human.visible=props.human;s.controls.enabled=!props.locked;s.model?.traverse(o=>{if(o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial)o.material.wireframe=props.wire;});s.render();},[props.grid,props.human,props.wire,props.locked]);
  return <div className="viewer" ref={host} data-testid="viewer"><div className="grid-label">{props.grid ? `${spacing >= 1 ? `${spacing} m` : `${spacing*1000} mm`}` : ''}</div>{props.measuring&&<div className="measurement-label glass" role="status">{measurement||'모델 위의 두 점을 선택하세요'}</div>}{loading && <div className="viewer-loading"><span className="spinner"/>모델 불러오는 중</div>}</div>;
});
