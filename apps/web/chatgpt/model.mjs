export const base = 'https://corearc.kr/ideastage/view#v1.'
const number = { type:'number', minimum:-10000, maximum:10000 }
const vector = { type:'array', items:number, minItems:3, maxItems:3 }
export const schema = {
  type:'object', additionalProperties:false, required:['parts'],
  properties:{parts:{type:'array',minItems:1,maxItems:80,items:{
    type:'object',additionalProperties:false,required:['shape','center','size'],
    properties:{
      shape:{type:'string',enum:['box','cylinder','sphere','cone','torus','roof']},
      material:{type:'string',enum:['white','concrete','wood','steel','glass','brick','black']},
      heights:{type:'array',minItems:9,maxItems:9,items:{type:'number',minimum:-1,maximum:1},description:'Required only on roof. 3x3 quadratic NURBS control heights from -Y to +Y, X varies fastest. Local Z = value * size[2]/2. Open surface.'},
      center:{...vector,description:'XYZ center in meters, Z up'},
      size:{...vector,description:'Positive XYZ dimensions in meters. Cylinder and cone axis Z. Torus tube diameter = height.'},
      rotation:{...vector,description:'XYZ Euler degrees'},
      count:{type:'integer',minimum:1,maximum:60},
      step:{...vector,description:'XYZ translation per copy in meters'}
    }
  }}}
}
export function validate(model){
  const check = (ok)=>{if(!ok)throw Error('Invalid model')}
  check(model && Object.keys(model).join() === 'parts' && Array.isArray(model.parts))
  check(model.parts.length>0 && model.parts.length<=80)
  let total=0
  for(const p of model.parts){
    const fields=schema.properties.parts.items.properties
    check(p && Object.keys(p).every(k=>Object.hasOwn(fields,k)) && fields.shape.enum.includes(p.shape))
    for(const v of [p.center,p.size,p.rotation??[0,0,0],p.step??[0,0,0]])
      check(Array.isArray(v)&&v.length===3&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=10000))
    check(p.size.every(n=>n>=0.0001))
    check(p.material===undefined||fields.material.enum.includes(p.material))
    check(p.shape==='roof'?Array.isArray(p.heights)&&p.heights.length===9&&p.heights.every(n=>Number.isFinite(n)&&Math.abs(n)<=1):p.heights===undefined)
    if(p.shape==='torus')check(p.size[2]*2<Math.min(...p.size.slice(0,2)))
    const count=p.count===undefined?1:p.count
    check(Number.isInteger(count)&&count>=1&&count<=60&&(count===1||p.step?.some(Boolean)))
    check((total+=count)<=300 && p.rotation!==null && p.step!==null)
  }
  check(JSON.stringify(model).length<=5600)
  return model
}
export function link(model){
  return base+btoa(JSON.stringify(validate(model))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
export function decode(hash){
  if(!/^#v1\.[\w-]{1,7500}$/.test(hash)) throw Error('Invalid link')
  return validate(JSON.parse(atob(hash.slice(4).replaceAll('-','+').replaceAll('_','/'))))
}
