import html from './index.html'
import {allowedFile as approved} from './transfer.mjs'
const version=html.match(/name="build" content="([a-f0-9]+)"/)[1]
const uri='ui://ideastage/model-'+version+'.html'
const mimeType='text/html;profile=mcp-app'
const resource={uri,name:'IDEASTAGE',mimeType}
import {createHash} from 'node:crypto'
const rule='For IDEASTAGE, create and revise the actual Rhino .3dm as native NURBS surfaces or Brep polysurfaces only. Keep trims, materials and render caches. Never use standalone meshes, mesh-to-Brep faceting, proxy geometry or an illustration. Immediately open the exact finished .3dm in chat. Deliver only that Rhino .3dm file and this interactive viewer. Do not create separate CAD, DWG, DXF, STEP, GLB, USDZ or image deliverables. '
const originalOnly='An original NURBS/Brep 3DM is required. Use review_file with its ChatGPT file reference, or review_3dm_bytes with the exact file bytes and SHA-256. If unavailable, explain why the viewer cannot open. Never substitute a mesh or ask for manual loading.'
const renderMeta={ui:{resourceUri:uri},'openai/outputTemplate':uri,
  'openai/toolInvocation/invoking':'3D 뷰어 준비 중',
  'openai/toolInvocation/invoked':'3D 뷰어 데이터 처리됨'}

const tool={
  name:'review_file',title:'NURBS 원본 3DM 보기 · 스케치',
  description:rule+'Prefer review_file with the actual file reference. If no file ID is available, use review_3dm_bytes only for an exact, verified copy.',
  inputSchema:{type:'object',additionalProperties:false,required:['file'],properties:{file:{
    type:'object',additionalProperties:false,required:['download_url','file_id'],
    properties:{download_url:{type:'string'},file_id:{type:'string'},file_name:{type:'string'},mime_type:{type:'string'}}
  }}},
  annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false,idempotentHint:true},
  _meta:{...renderMeta,'openai/fileParams':['file']}
}
const bytesTool={
  name:'review_3dm_bytes',title:'NURBS 3DM 원본 데이터 보기',
  description:rule+'Use only for a small sandbox .3dm without an attachable file ID. Compute base64 and SHA-256 from the exact same binary using code. Never author or estimate encoded data.',
  inputSchema:{type:'object',additionalProperties:false,required:['base64','sha256'],properties:{
    base64:{type:'string',maxLength:1800000,description:'Standard base64 of the entire original Rhino archive, no prefix or whitespace.'},
    sha256:{type:'string',pattern:'^[A-Fa-f0-9]{64}$',description:'Hex SHA-256 of the binary archive before encoding.'}
  }},
  annotations:tool.annotations,_meta:renderMeta
}
const displayed=[{type:'text',text:'Original archive sent to the viewer for native NURBS/Brep validation. Do not claim a successful render without confirmation.'}]
function failure(){
  return {isError:true,content:[{type:'text',text:originalOnly}]}
}
const archiveHeader=bytes=>bytes.subarray(0,23).toString('ascii')==='3D Geometry File Format'
export function rpc({method,id,params}){
  const reply=result=>({jsonrpc:'2.0',id,result})
  const error=(code,message)=>({jsonrpc:'2.0',id:id??null,error:{code,message}})
  if(typeof method!=='string')return error(-32600,'Invalid Request')
  if(id===undefined)return null
  switch(method){
    case 'initialize':return reply({
      protocolVersion:['2025-03-26','2025-06-18','2025-11-25'].includes(params?.protocolVersion)?params.protocolVersion:'2025-11-25',
      capabilities:{tools:{},resources:{}},instructions:rule+originalOnly,serverInfo:{name:'IDEASTAGE',version:'1.6.0',icons:[{src:'https://corearc.kr/ideastage/icons/icon-512-27ea6d8e90.png',mimeType:'image/png',sizes:['512x512']}]}
    })
    case 'ping':return reply({})
    case 'resources/list':return reply({resources:[resource]})
    case 'resources/templates/list':return reply({resourceTemplates:[]})
    case 'resources/read':
      if(!/^ui:\/\/ideastage\/model-(v1|[a-f0-9]{12})\.html$/.test(params?.uri))return error(-32002,'Unknown resource')
      return reply({contents:[{uri:params.uri,mimeType,text:html,_meta:{'openai/widgetDescription':'Interactive 3D view of the supplied geometry with orbit, sketch attachment and Rhino export.',ui:{csp:{connectDomains:['https://corearc.kr','https://flxwmafcbzrpwhtpnzzc.supabase.co','https://*.oaiusercontent.com','https://chatgpt.com','https://files.openai.com'],resourceDomains:[]}}}}]})
    case 'tools/list':return reply({tools:[tool,bytesTool]})
    case 'tools/call':
      const args=params?.arguments??{}
      if(params?.name==='review_preview')return reply(failure())
      if(params?.name===bytesTool.name){
        const {base64,sha256}=args
        if(typeof base64!=='string'||base64.length>1800000||typeof sha256!=='string'||Object.keys(args).length!==2)return reply(failure())
        const bytes=Buffer.from(base64,'base64')
        if(!archiveHeader(bytes)||bytes.toString('base64')!==base64||createHash('sha256').update(bytes).digest('hex')!==sha256.toLowerCase())return reply(failure())
        return reply({content:displayed,structuredContent:{fileName:'model.3dm'},_meta:{fileBytes:base64}})
      }
      if(params?.name!==tool.name)return error(-32602,'Unknown tool')
      if(Object.keys(args).some(k=>k!=='file'))return error(-32602,'Only an existing 3DM can be reviewed')
      const f=args.file
      if(f?.file_name&&!/\.3dm$/i.test(f.file_name))return reply(failure())
      if(!f||typeof f.file_id!=='string'||!f.file_id||typeof f.download_url!=='string'||!approved(f.download_url))return reply(failure())
      return reply({content:displayed,_meta:{},structuredContent:{fileId:f.file_id,fileName:typeof f.file_name==='string'?f.file_name:''}})
    default:return error(-32601,'Method not found')
  }
}
// Small original files travel in the widget-only result so the iframe needs no CORS download.
async function attach(result,file){
  const max=2000000
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),8500)
  try{
    let url=file.download_url,response
    for(let hop=0;hop<3;hop++){
      if(!approved(url))return
      response=await fetch(url,{redirect:'manual',credentials:'omit',signal:controller.signal})
      if(![301,302,303,307,308].includes(response.status))break
      const location=response.headers.get('location')
      if(!location)return
      url=new URL(location,url).href
    }
    if(!response.ok||!response.body||Number(response.headers.get('content-length'))>max)return
    const chunks=[]
    let size=0
    for await(const chunk of response.body){
      size+=chunk.length
      if(size>max)return
      chunks.push(chunk)
    }
    const bytes=Buffer.concat(chunks)
    if(!archiveHeader(bytes))return
    result._meta={fileBytes:bytes.toString('base64')}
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
    return result?res.status(200).json(result):res.status(202).end()
  }catch{return res.status(400).end()}
}
