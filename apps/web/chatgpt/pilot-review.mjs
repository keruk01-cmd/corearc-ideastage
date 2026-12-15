// Developer-only, local viewer. Requires Supabase CLI access to the existing project.
// No public read API, saved case files, or case data in console output.
import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../../../',import.meta.url))
const local=fileURLToPath(new URL('../../../.local/supa360/supabase.exe',import.meta.url))
const cli=existsSync(local)?local:'supabase'
const run=promisify(execFile)
const token=randomBytes(24).toString('hex')
const html=`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>IDEASTAGE · 사용 연구</title>
<style>
body{font:15px system-ui;margin:5vh auto;background:#f3f4f6;color:#202426;width:92%;max-width:1120px}
h1{letter-spacing:-1px}small{color:#536571}article{background:white;border-radius:14px;overflow:hidden;padding:16px}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(340px,100%),1fr));gap:16px;margin-top:24px}
img{width:100%;height:250px;object-fit:contain;background:#d7dade;border-radius:8px}
p{white-space:pre-wrap;overflow-wrap:anywhere}a{color:#184eab;margin-right:16px}
</style><body><small>COREARC　/　IDEASTAGE</small><h1>사용 연구</h1>
<p>참여자가 공유한 스케치 선과 수정 메모입니다. 모델 배경과 ChatGPT 대화는 포함되지 않습니다.</p>
<nav id="pages"></nav><section id="cases"></section>
<script>
const offset=Math.max(0,Number(new URLSearchParams(location.search).get('offset'))||0)
fetch(location.pathname+'/cases?offset='+offset).then(r=>r.json()).then(items=>{
 const list=document.getElementById('cases')
 if(!items.length)list.textContent='공유된 사례가 없습니다.'
 for(const item of items.slice(0,12)){
   const article=document.createElement('article'),image=new Image(),memo=document.createElement('p'),stamp=document.createElement('small')
   image.src='data:image/png;base64,'+item.ink_png
   image.alt='스케치'
   memo.textContent=item.memo||'메모 없음'
   stamp.textContent=new Date(item.created_at).toLocaleString('ko-KR')
   article.append(image,memo,stamp);list.append(article)
 }
 for(const [show,label,n] of [[offset>0,'이전',offset-12],[items.length>12,'다음',offset+12]]){
   if(show){const a=document.createElement('a');a.href='?offset='+n;a.textContent=label;document.querySelector('nav').append(a)}
 }
}).catch(()=>document.getElementById('cases').textContent='조회 실패 · Supabase 관리자 연결을 확인하세요.')
</script></body></html>`
const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'self'; frame-ancestors 'none'")
  const url=new URL(req.url,'http://localhost')
  if(req.headers.host!=='127.0.0.1:'+server.address().port||req.method!=='GET')return res.writeHead(403).end()
  if(url.pathname==='/'+token)return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html)
  if(url.pathname!=='/'+token+'/cases')return res.writeHead(404).end()
  const offset=Number(url.searchParams.get('offset'))
  if(!Number.isSafeInteger(offset)||offset<0||offset>3000)return res.writeHead(400).end()
  try{
    const sql='select created_at, memo, ink_png from public.ideastage_pilot_cases where device_hash in (select device_hash from public.ideastage_pilot_consents where accepted_at>now()-interval \'30 days\') order by created_at desc, id limit 13 offset '+offset
    const {stdout}=await run(cli,['db','query','--remote=flxwmafcbzrpwhtpnzzc','--read-only',sql,'--output','json'],{cwd:root,windowsHide:true,maxBuffer:5000000,timeout:25000})
    const data=JSON.parse(stdout)
    const rows=data.rows??data
    if(!Array.isArray(rows))throw Error()
    res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(rows))
  }catch{res.writeHead(503).end()}
})
server.listen(0,'127.0.0.1',()=>{
  const url='http://127.0.0.1:'+server.address().port+'/'+token
  if(process.argv.includes('--check')){
    fetch(url+'/cases').then(async r=>{
      if(!r.ok||!Array.isArray(await r.json()))throw Error()
      console.log('PASS local read-only dashboard')
    }).catch(()=>{console.error('Dashboard check failed');process.exitCode=1}).finally(()=>server.close())
  }else{
    if(process.platform==='win32'&&process.argv.includes('--open'))
      execFile('explorer.exe',[url],{windowsHide:true},()=>{})
    console.log('IDEASTAGE · 15분 동안 이 PC에서 열 수 있습니다.\n'+url)
    setTimeout(()=>server.close(),900000)
  }
})
