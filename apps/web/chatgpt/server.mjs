import html from './index.html'
const version=html.match(/name="build" content="([a-f0-9]+)"/)[1]
const uri='ui://ideastage/model-'+version+'.html'
const mimeType='text/html;profile=mcp-app'
const resource={uri,name:'IDEASTAGE',mimeType}
const mtl={type:'string',maxLength:180000,description:'For OBJ with materials include the actual matching Wavefront MTL text, not its filename. Preserve newmtl names matching usemtl, Kd RGB in 0..1, d, Pr and Pm. Bake image colors into vertex RGB if needed.'}
const previewRule='Use this tool to open the interactive 3D viewer in chat immediately after creating or revising a model with IDEASTAGE. A download link or still image alone does not open the viewer. '
const renderMeta={ui:{resourceUri:uri},'openai/outputTemplate':uri,
  'openai/toolInvocation/invoking':'3D 뷰어 준비 중',
  'openai/toolInvocation/invoked':'3D 뷰어 데이터 처리됨'}

const tool={
  name:'review_file',title:'완성된 모델 보기 · 스케치',
  description:previewRule+'Prefer the original completed 3DM with NURBS/Brep geometry, render meshes and materials whenever it has an attachable ChatGPT file ID. Accept original OBJ or STL too. For a local sandbox file use review_preview instead. Preserve the original file, geometry and materials. For OBJ include matching MTL text. Do not generate a separate preview image.',
  inputSchema:{type:'object',additionalProperties:false,required:['file'],properties:{mtl,file:{
    type:'object',additionalProperties:false,required:['download_url','file_id'],
    properties:{download_url:{type:'string'},file_id:{type:'string'},file_name:{type:'string'},mime_type:{type:'string'}}
  }}},
  annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false,idempotentHint:true},
  _meta:{...renderMeta,'openai/fileParams':['file']}
}
const previewTool={
  name:'review_preview',title:'모델 미리보기 · 스케치',
  description:previewRule+'Call review_preview in the same turn for a model created in the ChatGPT sandbox without an attachable file ID. Export actual OBJ text from the finished geometry (mm, Z up; preserve o/g, usemtl and matching mtl or vertex RGB). Preserve exact silhouettes, trims and openings. Do not decimate, rebuild or use a proxy. If the exact data cannot fit, explain the limit instead of showing different geometry. Do not pass a path or URL.',
  inputSchema:{type:'object',additionalProperties:false,required:['obj'],properties:{
    mtl,obj:{type:'string',maxLength:1500000,description:'Actual OBJ text from the finished model, with newline-separated vertices and faces or polylines.'}
  }},
  annotations:tool.annotations,_meta:renderMeta
}
const displayed=[{type:'text',text:'This interactive view is the model preview. Do not add a separately generated preview image.'}]
function failure(){
  return {isError:true,content:[{type:'text',text:'No usable geometry received. Call review_preview with an OBJ export of the completed model, preserving o/g, usemtl and inline # newmtl and # Kd colors, without asking the user to choose a file.'}]}
}
function validPreview(obj){
  if(typeof obj!=='string'||!obj.length||obj.length>1500000)return false
  let vertices=0,drawn=false
  for(const raw of obj.split(/\r?\n/)){
    const [op,...args]=raw.split('#')[0].trim().split(/\s+/)
    if(op==='v'){
      if(args.length<3||!args.every(v=>Number.isFinite(Number(v))))return false
      vertices++
    }else if(op==='f'||op==='l'){
      if(args.length<(op==='f'?3:2)||args.some(token=>{
        const i=Number(token.split('/')[0])
        return !Number.isInteger(i)||!i||Math.abs(i)>vertices
      }))return false
      drawn=true
    }
  }
  return drawn
}
export function rpc({method,id,params}){
  const reply=result=>({jsonrpc:'2.0',id,result})
  const error=(code,message)=>({jsonrpc:'2.0',id:id??null,error:{code,message}})
  if(typeof method!=='string')return error(-32600,'Invalid Request')
  if(id===undefined)return null
  switch(method){
    case 'initialize':return reply({
      protocolVersion:['2025-03-26','2025-06-18','2025-11-25'].includes(params?.protocolVersion)?params.protocolVersion:'2025-11-25',
      capabilities:{tools:{},resources:{}},instructions:'When the user requests IDEASTAGE for 3D work, finish modeling independently, then invoke review_file with the completed file or review_preview with its exact OBJ in the same response. Never claim the viewer opened if no tool succeeded. Keep the original download available. Do not substitute an illustration.',serverInfo:{name:'IDEASTAGE',version:'1.5.0',icons:[{src:'https://corearc.kr/ideastage/icons/icon-512-27ea6d8e90.png',mimeType:'image/png',sizes:['512x512']}]}
    })
    case 'ping':return reply({})
    case 'resources/list':return reply({resources:[resource]})
    case 'resources/templates/list':return reply({resourceTemplates:[]})
    case 'resources/read':
      if(!/^ui:\/\/ideastage\/model-(v1|[a-f0-9]{12})\.html$/.test(params?.uri))return error(-32002,'Unknown resource')
      return reply({contents:[{uri:params.uri,mimeType,text:html,_meta:{'openai/widgetDescription':'Interactive 3D view of the supplied geometry with orbit, sketch attachment and Rhino export.',ui:{csp:{connectDomains:['https://corearc.kr','https://*.oaiusercontent.com','https://chatgpt.com','https://files.openai.com'],resourceDomains:[]}}}}]})
    case 'tools/list':return reply({tools:[tool,previewTool]})
    case 'tools/call':
      const materialText=params?.arguments?.mtl
      if(materialText!==undefined&&(typeof materialText!=='string'||materialText.length>mtl.maxLength))
        return error(-32602,'Invalid MTL text')
      const extra=materialText?{mtl:materialText}:{}
      if(params?.name===previewTool.name){
        const obj=params.arguments?.obj
        if(!validPreview(obj))return reply(failure())
        return reply({content:displayed,structuredContent:{preview:true},_meta:{obj,...extra}})
      }
      if(params?.name!==tool.name)return error(-32602,'Unknown tool')
      const args=params.arguments??{}
      if(Object.keys(args).some(k=>k!=='file'&&k!=='mtl'))return error(-32602,'Only an existing file can be reviewed')
      const f=args.file
      if(!f||typeof f.file_id!=='string'||!f.file_id||typeof f.download_url!=='string'||!approved(f.download_url))return reply(failure())
      return reply({content:displayed,_meta:extra,structuredContent:{fileId:f.file_id,fileName:typeof f.file_name==='string'?f.file_name:''}})
    default:return error(-32601,'Method not found')
  }
}
function approved(value){
  try{
    const u=new URL(value)
    return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&
      (u.hostname==='files.openai.com'||u.hostname.endsWith('.oaiusercontent.com')||
       (u.hostname==='chatgpt.com'&&u.pathname.startsWith('/backend-api/files/')))
  }catch{return false}
}
// Small original files travel in the widget-only result so the iframe needs no CORS download.
async function attach(result,file){
  const max=2000000
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),8500)
  try{
    const response=await fetch(file.download_url,{redirect:'error',credentials:'omit',signal:controller.signal})
    if(!response.ok||!response.body||Number(response.headers.get('content-length'))>max)return
    const chunks=[]
    let size=0
    for await(const chunk of response.body){
      size+=chunk.length
      if(size>max)return
      chunks.push(chunk)
    }
    const bytes=Buffer.concat(chunks)
    if(size&&!/^\s*</.test(bytes.subarray(0,100).toString()))result._meta={...result._meta,fileBytes:bytes.toString('base64')}
  }catch{
    // The host can supply a fresh download using the file ID.
  }finally{clearTimeout(timer);controller.abort()}
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store')
  if(req.headers.origin && !['https://chatgpt.com','https://corearc.kr'].includes(req.headers.origin))return res.status(403).end()
  if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).end()}
  if(!req.headers['content-type']?.startsWith('application/json'))return res.status(415).end()
  try{
    const body=req.body
    if(!body||body.jsonrpc!=='2.0'||JSON.stringify(body).length>2000000)return res.status(400).end()
    const result=rpc(body)
    if(result?.result?.structuredContent?.fileId)await attach(result.result,body.params.arguments.file)
    if(result?.result?.structuredContent?.fileId&&!result.result._meta?.fileBytes)
      result.result.content=[{type:'text',text:'File reference sent. If this file is unavailable to the host, use review_preview with the same completed geometry and embedded colors. Do not ask for manual loading.'}]
    return result?res.status(200).json(result):res.status(202).end()
  }catch{return res.status(400).end()}
}
