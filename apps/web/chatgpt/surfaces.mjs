import {Vector3,Euler,BufferGeometry,Float32BufferAttribute} from 'three'
const q=Math.SQRT1_2
const ring=[[1,0,1],[1,1,q],[0,1,1],[-1,1,q],[-1,0,1],[-1,-1,q],[0,-1,1],[1,-1,q],[1,0,1]]
const square=[[1,1,1],[-1,1,1],[-1,-1,1],[1,-1,1],[1,1,1]]
// Piecewise Bezier spans. Store Euclidean control points and positive weights.
export function surface(p){
  const [a,b,c]=p.size.map(v=>v/2)
  if(p.shape==='roof'){
    const grid=[-1,0,1].map((x,i)=>[-1,0,1].map((y,j)=>[a*x,b*y,c*p.heights[j*3+i],1]))
    return {grid,du:2,dv:2}
  }
  const box=p.shape==='box'
  let profile=[[0,-1,1],[1,-1,1],[1,1,1],[0,1,1]]
  if(p.shape==='cone')profile.splice(2,1)
  if(p.shape==='sphere')profile=[[0,-1,1],[1,-1,q],[1,0,1],[1,1,q],[0,1,1]]
  if(p.shape==='torus')profile=ring.map(([r,z,w])=>[1+(r-1)*c/a,z,w])
  const grid=(box?square:ring).map(([x,y,u])=>profile.map(([r,z,v])=>[a*r*x,b*r*y,c*z,u*v]))
  return {grid,du:box?1:2,dv:['sphere','torus'].includes(p.shape)?2:1}
}
export function* instances(parts){
  for(const [index,p] of parts.entries()){
    const net=surface(p)
    const rotation=new Euler(...(p.rotation||[0,0,0]).map(v=>v*Math.PI/180))
    for(let i=0;i<(p.count||1);i++){
      const center=new Vector3(...p.center).addScaledVector(new Vector3(...(p.step||[0,0,0])),i)
      yield {net,rotation,center,index,p}
    }
  }
}
const basis=(d,t)=>d===1?[1-t,t]:[(1-t)**2,2*t*(1-t),t*t]
export function preview({grid,du,dv}){
  const xyz=[],tri=[]
  const m=du===1?1:16,n=dv===1?1:16
  for(let u=0;u<grid.length-1;u+=du)for(let v=0;v<grid[0].length-1;v+=dv){
    for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
      const U=basis(du,i/m),V=basis(dv,j/n)
      let x=0,y=0,z=0,w=0
      for(let k=0;k<=du;k++)for(let l=0;l<=dv;l++){
        const cp=grid[u+k][v+l],f=U[k]*V[l]*cp[3]
        x+=cp[0]*f;y+=cp[1]*f;z+=cp[2]*f;w+=f
      }
      const t=xyz.length/3
      xyz.push(x/w,y/w,z/w)
      if(i&&j)tri.push(t-n-2,t-1,t,t-n-2,t,t-n-1)
    }
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3))
  geo.setIndex(tri);geo.computeVertexNormals()
  return geo
}
export const finishes={
  white:['백색',0xfaf9f5,1,.9,0],concrete:['콘크리트',0xaba9a3,1,.94,0],
  wood:['목재',0xc18a56,1,.68,0],steel:['금속',0x9cabbd,1,.32,.48],
  glass:['유리',0x89cce1,.36,.15,.08],brick:['벽돌',0xaa5842,1,.88,0],
  leather:['가죽',0xede9df,1,.48,0],rubber:['고무',0x272728,1,.85,0],
  textile:['직물',0xc8c4ba,1,.98,0],black:['흑색',0x343537,1,.64,.12]
}
