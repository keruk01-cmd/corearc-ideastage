import {useEffect,useRef,useState} from 'react';
import type {InputAsset} from './media';
type Recognition={lang:string;continuous:boolean;interimResults:boolean;start:()=>void;stop:()=>void;abort:()=>void;onresult:((event:{resultIndex:number;results:{length:number;[key:number]:{isFinal:boolean;[key:number]:{transcript:string}}}})=>void)|null;onerror:((event:{error:string})=>void)|null;onend:(()=>void)|null};
export function useVoiceInput(onText:(text:string)=>void,onAudio:(asset:InputAsset)=>void,onError:(message:string)=>void){
 const [listening,setListening]=useState(false),[interim,setInterim]=useState('');
 const active=useRef(false),mounted=useRef(true),recognizer=useRef<Recognition|null>(null),recorder=useRef<MediaRecorder|null>(null),stream=useRef<MediaStream|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const callbacks=useRef({onText,onAudio,onError});callbacks.current={onText,onAudio,onError};
 const cleanup=()=>{if(timer.current)clearTimeout(timer.current);timer.current=null;stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;active.current=false;if(mounted.current){setListening(false);setInterim('');}};
 const stop=()=>{recognizer.current?.stop();if(recorder.current?.state==='recording')recorder.current.stop();cleanup();};
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;recognizer.current?.abort();if(recorder.current?.state==='recording')recorder.current.stop();cleanup();};},[]);
 const start=async()=>{
  const browser=window as unknown as {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};const Constructor=browser.SpeechRecognition||browser.webkitSpeechRecognition;
  if(!Constructor||!window.MediaRecorder){callbacks.current.onError('이 브라우저는 음성 입력을 지원하지 않습니다. Chrome에서 열거나 직접 입력해 주세요.');return;}
  if(active.current)return;active.current=true;setListening(true);let sawText=false,failed=false;
  try{
   const s=await navigator.mediaDevices.getUserMedia({audio:true,video:false});if(!active.current||!mounted.current){s.getTracks().forEach(t=>t.stop());return;}stream.current=s;
   const r=new MediaRecorder(s),chunks:BlobPart[]=[];let bytes=0;recorder.current=r;
   r.ondataavailable=e=>{bytes+=e.data.size;if(bytes<=10*1024*1024)chunks.push(e.data);else{failed=true;callbacks.current.onError('음성은 10MB 이하로 녹음해 주세요.');stop();}};
   r.onstop=()=>{if(mounted.current&&!failed&&chunks.length)callbacks.current.onAudio({id:crypto.randomUUID(),name:'음성 녹음',kind:'audio',blob:new Blob(chunks,{type:r.mimeType}),frames:[],times:[]});};
   const recognition=new Constructor();recognizer.current=recognition;recognition.lang='ko-KR';recognition.continuous=true;recognition.interimResults=true;
   recognition.onresult=e=>{if(!mounted.current)return;let partial='';for(let i=e.resultIndex;i<e.results.length;i++){const text=e.results[i][0].transcript;if(e.results[i].isFinal){sawText=true;callbacks.current.onText(text);}else partial+=text;}setInterim(partial);};
   recognition.onerror=e=>{failed=true;if(mounted.current)callbacks.current.onError(e.error==='not-allowed'?'마이크 권한이 필요합니다. 브라우저 권한을 확인해 주세요.':'음성을 텍스트로 변환하지 못했습니다. 연결을 확인하거나 직접 입력해 주세요.');stop();};
   recognition.onend=()=>{if(recorder.current?.state==='recording')recorder.current.stop();cleanup();if(mounted.current&&!sawText&&!failed)callbacks.current.onError('인식된 말이 없습니다. 다시 말하거나 직접 입력해 주세요.');};
   r.start(1000);recognition.start();timer.current=setTimeout(stop,55000);
  }catch{failed=true;recognizer.current?.abort();if(recorder.current?.state==='recording')recorder.current.stop();cleanup();if(mounted.current)callbacks.current.onError('마이크를 시작하지 못했습니다. 권한을 확인해 주세요.');}
 };
 return {listening,interim,start,stop};
}
