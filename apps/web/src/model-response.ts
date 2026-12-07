type Progress={phase?:string;characters?:number};
export async function readModelResponse(response:Response,onProgress:(event:Progress)=>void){
 const type=response.headers.get('content-type')||'';
 if(type.includes('application/json')){const data=await response.json();if(!response.ok)throw Error(data.error||'AI 요청 실패');return data;}
 if(!type.includes('application/x-ndjson')||!response.body)throw Error('AI 서버 연결 또는 로그인을 확인해 주세요.');
 const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='',bytes=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;bytes+=value.length;if(bytes>4*1024*1024)throw Error('AI 응답이 너무 큽니다.');buffer+=decoder.decode(value,{stream:true});let at;while((at=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,at);buffer=buffer.slice(at+1);if(!line.trim())continue;const event=JSON.parse(line);if(event.type==='progress')onProgress(event);if(event.type==='result'){if(event.status<200||event.status>=300)throw Error(event.data?.error||'AI 요청 실패');return event.data;}}}throw Error('AI 응답이 중단됐습니다. 입력과 기존 모델은 유지됩니다.');}finally{await reader.cancel().catch(()=>{});}
}
