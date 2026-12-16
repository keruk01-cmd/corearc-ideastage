import {build} from 'esbuild'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {startWidget} from './widget-start.mjs'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const options={absWorkingDir:process.cwd(),bundle:true,minify:true,legalComments:'inline',charset:'utf8'}
const js=await build({...options,entryPoints:['viewer.mjs'],define:{'import.meta.url':'"https://corearc.kr/ideastage/cad/rhino3dm.module.js"'},external:['/ideastage/cad/*','module','fs','url','crypto','ws','path'],write:false})
const template=await readFile('index.html','utf8')
const runtime=JSON.parse(await readFile('plugin/.codex-plugin/plugin.json','utf8')).version
const app=js.outputFiles[0].text
const boot='('+startWidget.toString()+')(()=>{\n'+app+'\n},'+JSON.stringify(runtime)+')'
const source=template.replace('/*APP*/',()=>boot.replace(/<\/script/gi,'<\\/script'))
const version=createHash('sha256').update(source).digest('hex').slice(0,12)
const html=source.replaceAll('__BUILD_ID__',version)
await mkdir('dist/ideastage',{recursive:true})
await writeFile('dist/ideastage/view.html',html)
await writeFile('dist/ideastage/share.html',await readFile('share.html'))
const style=html.match(/<style id="viewerStyle">([\s\S]*?)<\/style>/)[1]
const main=html.match(/<main>([\s\S]*?)<\/main>/)[1]
const script=`window.ideastageRuntime?.("${version}",()=>{
  document.querySelector('meta[name=build]').content="${version}"
  document.getElementById('viewerStyle').textContent=${JSON.stringify(style)}
  document.querySelector('main').innerHTML=${JSON.stringify(main)}
  ;${app}
})`
const integrity='sha384-'+createHash('sha384').update(script).digest('base64')
await writeFile('dist/ideastage/viewer-runtime.js',script)
await writeFile('dist/ideastage/view-release.json',JSON.stringify({version,runtime,integrity,api:1}))
await writeFile('dist/ideastage/view.webmanifest',JSON.stringify({
  name:'IDEASTAGE Viewer',short_name:'IDEASTAGE',id:'/ideastage/view',
  start_url:'/ideastage/view',scope:'/ideastage/view',display:'standalone',
  icons:['192-80b08c4767','512-27ea6d8e90'].map(id=>({
    src:'/ideastage/icons/icon-'+id+'.png',type:'image/png',sizes:Array(2).fill(id.slice(0,3)).join('x')
  }))
}))
await build({...options,entryPoints:['server.mjs'],platform:'node',format:'esm',outfile:'dist/api/ideastage-mcp.mjs',
  banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url);"},
  plugins:[{name:'widget',setup(b){b.onLoad({filter:/index\.html$/},()=>({loader:'text',contents:html}))}}]})
