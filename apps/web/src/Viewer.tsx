import {finishMap} from './finish-texture.mjs';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {defaultFinish,finishes,type Finishes} from './finishes';
import {modelOutline} from './model-outline.mjs';
import {twoPointCamera} from './two-point.mjs';
import {navigationAction,orbitMouseAction} from './view-navigation.mjs';
import {createShadows} from './view-shadows.mjs';
import {prepareSurface,updateDepthRange} from './view-surface.mjs';
import type { CameraState, Sample, ViewerHandle, ViewMode } from './types';

type Props = { dark?:boolean; sample: Sample; mode: ViewMode; grid: boolean; human: boolean; wire: boolean; softness?:number;shadows?:boolean; fov:number; azimuth:number; elevation:number; edges:boolean; finishes:Finishes; locked: boolean; aligning?:boolean; onAligned?:()=>void; measuring?:boolean; target?:string; onSelect?:(id:string)=>void; onReady: () => void; onError: (message: string) => void };
type SceneState = { outline?:ReturnType<typeof modelOutline>; mode: ViewMode; renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera | THREE.OrthographicCamera; controls: OrbitControls; model?: THREE.Group; grid: THREE.Points; human: THREE.Group; bounds: THREE.Box3; shadows:ReturnType<typeof createShadows>; render: () => void; setMode: (mode: ViewMode, fit?: boolean, up?:number[]) => void; fit: () => void };

function applyAppearance(s:SceneState,props:Props){
 s.model?.traverse(mesh=>{
  if(!(mesh instanceof THREE.Mesh)||!(mesh.material instanceof THREE.MeshPhysicalMaterial))return;
  let node:THREE.Object3D|null=mesh;
  while(node&&!node.userData.object_id)node=node.parent;
  const id=node?.userData.object_id;
  const selected=id&&props.target===id;
  const finish=props.finishes[id]||props.finishes.all||defaultFinish;
  const preset=finishes[finish.kind],material=mesh.material;
  const opacity=THREE.MathUtils.clamp(finish.opacity??preset.opacity,0,1);
  material.map=material.bumpMap=finishMap(finish.kind);
  material.bumpScale=finish.kind==='brick'?.007:finish.kind==='timber'?.001:.002;
  material.color.set(finish.color);
  if(selected)material.color.lerp(new THREE.Color('#3996ff'),.24);
  material.emissive.set(selected?'#144c8a':'#000000');
  material.roughness=finish.roughness??preset.roughness;
  material.metalness=preset.metalness*opacity;
  material.ior=finish.ior??1.5;
  material.transmission=opacity>0&&opacity<1?1-opacity:0;
  mesh.geometry.computeBoundingBox();
  const size=mesh.geometry.boundingBox!.getSize(new THREE.Vector3());
  material.thickness=opacity<1?Math.max(.001,Math.min(size.x,size.y,size.z)):0;
  material.transparent=opacity<1;
  material.depthWrite=opacity>=1;
  material.opacity=opacity;
  mesh.castShadow=props.shadows!==false&&!props.wire&&opacity>0;
  s.renderer.shadowMap.needsUpdate=true;
  material.needsUpdate=true;
 });
 if(props.edges&&s.model&&!s.outline){s.outline=modelOutline(s.model);s.scene.add(s.outline.lines);}
}

function dispose(group: THREE.Object3D) {
  group.traverse(object => { const mesh = object as THREE.Mesh; mesh.geometry?.dispose(); if (mesh.material) (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach(m => m.dispose()); });
}

function humanPlacement(human:THREE.Group,bounds:THREE.Box3,size:THREE.Vector3){
 const gap=Math.max(.55,Math.min(2,size.x*.035));
 human.position.set(bounds.max.x+gap,Math.min(0,bounds.min.y),bounds.min.z+size.z*.8);
}

function humanFigure() {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: '#373737', roughness: 1 });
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
    orbit:(dx,dy)=>{const s=state.current;if(s){s.controls.rotateLeft(dx*.012);s.controls.rotateUp(dy*.012);s.controls.update();s.render();}},
    orient:(direction:number[])=>{const s=state.current;if(!s)return;const height=s.camera instanceof THREE.OrthographicCamera?(s.camera.top-s.camera.bottom)/s.camera.zoom:2*s.camera.position.distanceTo(s.controls.target)*Math.tan(THREE.MathUtils.degToRad(s.camera.fov)/2);const distance=Math.max(.1,s.camera.position.distanceTo(s.controls.target));s.setMode('surface',false,Math.abs(direction[1])===1&&!direction[0]&&!direction[2]?[0,0,-Math.sign(direction[1])]:[0,1,0]);const camera=s.camera as THREE.OrthographicCamera,aspect=host.current!.clientWidth/host.current!.clientHeight;camera.top=height/2;camera.bottom=-height/2;camera.right=height*aspect/2;camera.left=-camera.right;camera.up.set(0,1,0);const axis=new THREE.Vector3().fromArray(direction).normalize();if(Math.abs(axis.y)>.999)camera.up.set(0,0,-Math.sign(axis.y));camera.position.copy(s.controls.target).addScaledVector(axis,distance);camera.lookAt(s.controls.target);camera.updateProjectionMatrix();s.controls.update();s.render();},
    capture: (compact=false) => { state.current?.render(); return state.current?.renderer.domElement.toDataURL(compact?'image/jpeg':'image/png',.75) || ''; },
    camera: () => { const s = state.current!; return { position: s.camera.position.toArray(), target: s.controls.target.toArray(), mode: s.mode, fov:s.camera instanceof THREE.PerspectiveCamera?s.camera.fov:undefined, zoom: s.camera.zoom, up:s.camera.up.toArray(), orthoHeight:s.camera instanceof THREE.OrthographicCamera?s.camera.top-s.camera.bottom:undefined }; },
    restore: (c: CameraState) => { const s = state.current; if (!s) return; s.setMode(c.mode as ViewMode,false,c.up); s.camera.position.fromArray(c.position); s.controls.target.fromArray(c.target); if(c.up)s.camera.up.fromArray(c.up);if(c.fov&&s.camera instanceof THREE.PerspectiveCamera)s.camera.fov=c.fov;if(s.camera instanceof THREE.OrthographicCamera&&c.orthoHeight){const half=c.orthoHeight/2,aspect=host.current!.clientWidth/host.current!.clientHeight;s.camera.top=half;s.camera.bottom=-half;s.camera.left=-half*aspect;s.camera.right=half*aspect;}s.camera.zoom = c.zoom; s.camera.updateProjectionMatrix(); s.controls.update(); s.render(); }
  }), []);

  useEffect(() => {
    const element = host.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true }); }
    catch { propsRef.current.onError('이 기기에서 3D 화면을 시작하지 못했습니다. Safari를 다시 열어 주세요.'); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor('#f4f4f4');
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    element.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.add(measurementGroup.current);
    scene.add(new THREE.HemisphereLight('#ffffff', '#999999', 2.7));
    const sun = new THREE.DirectionalLight('#ffffff', 3.2); sun.position.set(-15,30,20); scene.add(sun);
    const shadows=createShadows(renderer,scene,sun);
    const camera = new THREE.PerspectiveCamera(38,1,.01,10000);
    const controls = new OrbitControls(camera,renderer.domElement);
    controls.enableDamping = false; controls.maxDistance = 1200; controls.minDistance = .2;
    const gridMaterial = new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{fadeCenter:{value:new THREE.Vector2()},fadeRadius:{value:65},pointSize:{value:1.7*renderer.getPixelRatio()},color:{value:new THREE.Color('#929292')}},vertexShader:`uniform vec2 fadeCenter; uniform float fadeRadius; uniform float pointSize; varying float fade; void main(){vec4 world=modelMatrix*vec4(position,1.0);float distanceFromCenter=length(world.xz-fadeCenter);fade=1.0-smoothstep(fadeRadius*0.20,fadeRadius,distanceFromCenter);gl_Position=projectionMatrix*viewMatrix*world;gl_PointSize=pointSize;}`,fragmentShader:`uniform vec3 color;varying float fade;void main(){float dotAlpha=1.0-smoothstep(0.25,0.5,length(gl_PointCoord-vec2(0.5)));float alpha=0.55*fade*dotAlpha;if(alpha<0.005)discard;gl_FragColor=vec4(color,alpha);}`});
    const dotGrid = new THREE.Points(new THREE.BufferGeometry(), gridMaterial);
    dotGrid.frustumCulled = false; scene.add(dotGrid);
    const human = humanFigure(); scene.add(human);
    let currentSpacing = 0;
    let disposed = false;
    const s: SceneState = { mode:props.mode,renderer,scene,camera,controls,shadows,grid:dotGrid,human,bounds:new THREE.Box3(new THREE.Vector3(0,0,-12),new THREE.Vector3(12,12,0)),
      render: () => {
        if (disposed) return;
        updateDepthRange(s.camera,s.bounds,s.controls.target);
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
        gridMaterial.uniforms.fadeCenter.value.set(s.controls.target.x,s.controls.target.z);
        gridMaterial.uniforms.fadeRadius.value=Math.min(currentSpacing*65,visibleHeight*1.4);
        const view=s.mode==='two-point'?twoPointCamera(s.camera,s.controls.target):s.camera;
        if(s.outline){s.outline.lines.visible=propsRef.current.edges;if(s.outline.lines.visible)s.outline.update(view);}
        renderer.setClearColor(propsRef.current.dark?'#222529':'#f4f4f4');renderer.render(scene,view);
        const m=view.matrixWorldInverse.elements;
        element.closest<HTMLElement>('.canvas-app')?.style.setProperty('--cube-transform','matrix3d('+[m[0],-m[1],m[2],0,-m[4],m[5],-m[6],0,m[8],-m[9],m[10],0,0,0,0,1].join(',')+')');
      },
      fit: () => {
        const framing=s.bounds.clone();
        const center = framing.getCenter(new THREE.Vector3());
        const size = framing.getSize(new THREE.Vector3()); const radius = Math.max(size.length()*.5,.0005);
        const mode = s.mode;
        const direction = mode==='surface'?s.camera.position.clone().sub(s.controls.target):mode==='two-point'?new THREE.Vector3(1,0,1):mode === 'top' ? new THREE.Vector3(0,1,.0001) : mode === 'front' ? new THREE.Vector3(0,.0001,1) : new THREE.Vector3(1,.8,1);
        const aspect = Math.max(element.clientWidth / Math.max(element.clientHeight,1),.2);
        const distance = radius / Math.sin(THREE.MathUtils.degToRad(propsRef.current.fov)/2) * Math.max(1,1/aspect) * 1.12;
        s.controls.target.copy(center); s.camera.position.copy(center).add(direction.normalize().multiplyScalar(distance));
        s.camera.zoom = 1;
        if (s.camera instanceof THREE.OrthographicCamera) { const half=radius*1.25*Math.max(1,1/aspect); s.camera.top=half; s.camera.bottom=-half; s.camera.left=-half*aspect; s.camera.right=half*aspect; }
        s.camera.updateProjectionMatrix(); s.controls.update(); s.render();
      },
      setMode: (mode,fit=true,up=[0,1,0]) => {
        s.mode=mode;
        const pos=s.camera.position.clone(),target=s.controls.target.clone();
        const aspect=element.clientWidth/Math.max(element.clientHeight,1);
        s.controls.dispose();
        s.camera=mode==='perspective'||mode==='two-point' ? new THREE.PerspectiveCamera(propsRef.current.fov,aspect,.01,10000) : new THREE.OrthographicCamera(-20*aspect,20*aspect,20,-20,.01,10000);
        s.camera.position.copy(pos); s.camera.up.fromArray(up);
        s.controls=new OrbitControls(s.camera,renderer.domElement); s.controls.target.copy(target);
        s.controls.mouseButtons.LEFT=null;s.controls.mouseButtons.MIDDLE=THREE.MOUSE.PAN;s.controls.mouseButtons.RIGHT=THREE.MOUSE.ROTATE;
        s.controls.touches.TWO=THREE.TOUCH.DOLLY_ROTATE;s.controls.enableRotate=true; s.controls.enabled=!propsRef.current.locked;
        if(mode==='two-point'){s.controls.minPolarAngle=.05;s.controls.maxPolarAngle=Math.PI-.05;}
        s.controls.minDistance=.001;s.controls.maxDistance=Math.max(12000,s.bounds.getSize(new THREE.Vector3()).length()*500);s.controls.minZoom=.001;s.controls.maxZoom=1000;
        s.controls.addEventListener('change',s.render); if(fit) s.fit();
      }
    };
    state.current=s; s.setMode(propsRef.current.mode);
    const resize=new ResizeObserver(() => { const w=element.clientWidth,h=element.clientHeight; if(!w||!h)return; renderer.setSize(w,h); if(s.camera instanceof THREE.PerspectiveCamera)s.camera.aspect=w/h; else {s.camera.left=-s.camera.top*w/h;s.camera.right=s.camera.top*w/h;} s.camera.updateProjectionMatrix();s.render(); });
    resize.observe(element);
    const lost=(event: Event)=>{event.preventDefault();propsRef.current.onError('3D 화면 연결이 끊겼습니다. 다시 불러오기를 눌러 주세요.');};
    renderer.domElement.addEventListener('webglcontextlost',lost);
    let down={x:0,y:0};
    const pointerDown=(e:PointerEvent)=>{down={x:e.clientX,y:e.clientY};if(e.pointerType==='touch')return;const action=orbitMouseAction(navigationAction(e.button,s.mode,e),e);if(e.button===0)s.controls.mouseButtons.LEFT=action;else if(e.button===1)s.controls.mouseButtons.MIDDLE=action;else if(e.button===2)s.controls.mouseButtons.RIGHT=action;};
    const focusAt=(e:MouseEvent|PointerEvent)=>{
      if(e.button!==0||!s.model||propsRef.current.locked||propsRef.current.measuring||propsRef.current.aligning)return;
      const rect=renderer.domElement.getBoundingClientRect(),view=s.mode==='two-point'?twoPointCamera(s.camera,s.controls.target):s.camera;
      const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),view);
      const hit=ray.intersectObject(s.model,true).find(h=>h.object instanceof THREE.Mesh);
      if(hit){
        let object:THREE.Object3D=hit.object;while(object.parent&&!object.userData.object_id)object=object.parent;
        const bounds=new THREE.Box3().setFromObject(object),center=bounds.getCenter(new THREE.Vector3()),radius=Math.max(bounds.getSize(new THREE.Vector3()).length()/2,.0005),aspect=Math.max(rect.width/rect.height,.2);
        const direction=s.camera.position.clone().sub(s.controls.target).normalize();
        if(s.camera instanceof THREE.PerspectiveCamera){const half=THREE.MathUtils.degToRad(s.camera.fov)/2,angle=Math.min(half,Math.atan(Math.tan(half)*aspect));s.camera.position.copy(center).addScaledVector(direction,radius/Math.sin(angle)*1.15);}
        else{const distance=s.camera.position.distanceTo(s.controls.target),half=radius*1.15*Math.max(1,1/aspect);s.camera.position.copy(center).addScaledVector(direction,distance);s.camera.top=half;s.camera.bottom=-half;s.camera.left=-half*aspect;s.camera.right=half*aspect;}
        s.camera.zoom=1;s.controls.target.copy(center);if(object.userData.object_id)propsRef.current.onSelect?.(object.userData.object_id);
      }else{
        // Pan to the clicked point on the plane through the current orbit target.
        const point=new THREE.Vector3(),plane=new THREE.Plane().setFromNormalAndCoplanarPoint(view.getWorldDirection(new THREE.Vector3()),s.controls.target);
        if(!ray.ray.intersectPlane(plane,point))return;const shift=point.sub(s.controls.target);s.camera.position.add(shift);s.controls.target.add(shift);
      }
      s.camera.updateProjectionMatrix();s.controls.update();s.render();
    };
    let lastTap={time:0,x:0,y:0};
    const touchFocus=(e:PointerEvent)=>{if(e.pointerType!=='touch'||Math.hypot(e.clientX-down.x,e.clientY-down.y)>6)return;const now=performance.now();if(now-lastTap.time<350&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<25){focusAt(e);lastTap.time=0;}else lastTap={time:now,x:e.clientX,y:e.clientY};};
    const pick=(e:PointerEvent)=>{
      if(e.button!==0||!s.model||Math.hypot(e.clientX-down.x,e.clientY-down.y)>6||propsRef.current.locked&&!propsRef.current.measuring)return;
      const rect=renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();const viewCamera=s.mode==='two-point'?twoPointCamera(s.camera,s.controls.target):s.camera;ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),viewCamera);
      const hit=ray.intersectObject(s.model,true).find(h=>h.object instanceof THREE.Mesh);if(!hit){if(!propsRef.current.aligning&&!propsRef.current.measuring)propsRef.current.onSelect?.('all');return;}
      if(propsRef.current.aligning&&hit.face){
        const normal=hit.face.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld)).normalize();
        if(normal.dot(s.camera.position.clone().sub(hit.point))<0)normal.negate();
        const distance=Math.max(s.camera.position.distanceTo(s.controls.target),1);
        s.setMode('surface',false,Math.abs(normal.y)>.98?[0,0,-1]:[0,1,0]);
        s.controls.target.copy(hit.point);s.camera.position.copy(hit.point).addScaledVector(normal,distance);
        if(s.camera instanceof THREE.OrthographicCamera){const half=Math.max(s.bounds.getSize(new THREE.Vector3()).length()*.65,1),aspect=rect.width/rect.height;s.camera.top=half;s.camera.bottom=-half;s.camera.left=-half*aspect;s.camera.right=half*aspect;}
        s.camera.updateProjectionMatrix();s.controls.update();s.render();propsRef.current.onAligned?.();return;
      }
      let object:THREE.Object3D|null=hit.object;while(object&&!object.userData.object_id)object=object.parent;
      if(!propsRef.current.measuring){propsRef.current.onSelect?.(object?.userData.object_id||'all');return;}
      let point=hit.point.clone(),snap=false,nearest=16;
      const mesh=hit.object as THREE.Mesh;const positions=mesh.geometry.getAttribute('position');
      for(let i=0;i<positions.count;i++){const candidate=new THREE.Vector3().fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld),screen=candidate.clone().project(viewCamera);const px=rect.left+(screen.x+1)*rect.width/2,py=rect.top+(1-screen.y)*rect.height/2;const distance=Math.hypot(px-e.clientX,py-e.clientY);if(distance<nearest){nearest=distance;point=candidate;snap=true;}}
      if(measurementPoints.current.length===2)clearMeasurement();measurementPoints.current.push(point);
      const radius=Math.max(s.bounds.getSize(new THREE.Vector3()).length()*.004,.025);const dot=new THREE.Mesh(new THREE.SphereGeometry(radius,12,8),new THREE.MeshBasicMaterial({color:'#d56731',depthTest:false}));dot.position.copy(point);dot.renderOrder=10;measurementGroup.current.add(dot);
      if(measurementPoints.current.length===2){const [a,b]=measurementPoints.current;const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([a,b]),new THREE.LineBasicMaterial({color:'#bd5827',depthTest:false}));line.renderOrder=10;measurementGroup.current.add(line);setMeasurement(`${(a.distanceTo(b)*1000).toLocaleString('ko-KR',{maximumFractionDigits:1})} mm · 직선 거리`);}else setMeasurement(snap?'꼭짓점 선택 · 두 번째 점을 선택하세요':'표면점 선택 · 두 번째 점을 선택하세요');s.render();
    };
    renderer.domElement.addEventListener('pointerdown',pointerDown,true);renderer.domElement.addEventListener('pointerup',pick);
    renderer.domElement.addEventListener('dblclick',focusAt);renderer.domElement.addEventListener('pointerup',touchFocus);
    return ()=>{disposed=true;resize.disconnect();s.controls.dispose();renderer.domElement.removeEventListener('webglcontextlost',lost);renderer.domElement.removeEventListener('pointerdown',pointerDown,true);renderer.domElement.removeEventListener('pointerup',pick);renderer.domElement.removeEventListener('dblclick',focusAt);renderer.domElement.removeEventListener('pointerup',touchFocus);shadows.dispose();dispose(scene);renderer.dispose();renderer.domElement.remove();state.current=null;};
  },[]);

  useEffect(()=>{
    const s=state.current;if(!s)return;let cancelled=false;setLoading(true);clearMeasurement();
    new GLTFLoader().load(props.sample.glb,gltf=>{
      if(cancelled){dispose(gltf.scene);return;}
      const previous=s.model;
      let surfaceIndex=0;gltf.scene.traverse(object=>{if(object instanceof THREE.Mesh)prepareSurface(object,surfaceIndex++,propsRef.current.wire);});
      if(s.outline){s.scene.remove(s.outline.lines);dispose(s.outline.lines);s.outline=undefined;}
      s.model=gltf.scene;s.scene.add(gltf.scene);s.bounds.setFromObject(gltf.scene);
      applyAppearance(s,propsRef.current);
      const footprint=s.bounds.getSize(new THREE.Vector3());
      humanPlacement(s.human,s.bounds,footprint);s.human.visible=propsRef.current.human&&footprint.y>=1.75;
      s.shadows.update(s.bounds,s.model,propsRef.current.shadows!==false&&!propsRef.current.wire,propsRef.current.azimuth,propsRef.current.elevation,propsRef.current.shadows,propsRef.current.softness);
      if(previous){s.scene.remove(previous);dispose(previous);}
      s.fit();setLoading(false);propsRef.current.onReady();
    },undefined,()=>{if(!cancelled){setLoading(false);propsRef.current.onError('모델을 불러오지 못했습니다. 연결을 확인하고 다시 시도해 주세요.');}});
    return ()=>{cancelled=true;};
  },[props.sample.glb]);
  useEffect(()=>{if(state.current?.mode!==props.mode)state.current?.setMode(props.mode);},[props.mode]);
  useEffect(()=>{clearMeasurement();},[props.measuring]);
  useEffect(()=>{if(state.current){applyAppearance(state.current,props);state.current.render();}},[props.target,props.finishes,props.edges]);
  useEffect(()=>{const s=state.current;if(!s)return;s.grid.visible=props.grid;s.human.visible=props.human&&s.bounds.max.y-s.bounds.min.y>=1.75;s.controls.enabled=!props.locked;s.model?.traverse(o=>{if(o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial)o.material.wireframe=props.wire;});if(s.camera instanceof THREE.PerspectiveCamera){s.camera.fov=props.fov;s.camera.updateProjectionMatrix();}s.shadows.update(s.bounds,s.model,props.shadows!==false&&!props.wire,props.azimuth,props.elevation,props.shadows,props.softness);s.render();},[props.dark,props.grid,props.human,props.wire,props.locked,props.shadows,props.azimuth,props.elevation,props.softness,props.fov]);
  return <div className="viewer" ref={host} data-testid="viewer"><div className="grid-label">{props.grid ? `${spacing >= 1 ? `${spacing} m` : `${spacing*1000} mm`}` : ''}</div>{props.measuring&&<div className="measurement-label glass" role="status">{measurement||'모델 위의 두 점을 선택하세요'}</div>}{loading && <div className="viewer-loading"><span className="spinner"/>모델 불러오는 중</div>}</div>;
});
