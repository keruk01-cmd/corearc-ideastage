import {useEffect,useRef,useState} from 'react';

type SpeechResult={isFinal:boolean;0:{transcript:string}};
type Recognition={
 lang:string;continuous:boolean;interimResults:boolean;start:()=>void;stop:()=>void;abort:()=>void;
 onresult:((event:{results:ArrayLike<SpeechResult>})=>void)|null;
 onspeechstart:(()=>void)|null;onspeechend:(()=>void)|null;onend:(()=>void)|null;
 onerror:((event:{error:string})=>void)|null;
};

export function useVoiceInput(onText:(text:string)=>void,onError:(message:string)=>void){
 const [listening,setListening]=useState(false),[interim,setInterim]=useState('');
 const session=useRef<{stop:()=>void;cancel:()=>void}|null>(null);
 const callbacks=useRef({onText,onError});callbacks.current={onText,onError};
 useEffect(()=>()=>session.current?.cancel(),[]);
 const start=()=>{
  if(session.current)return;
  const browser=window as unknown as {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition};
  const Constructor=browser.SpeechRecognition||browser.webkitSpeechRecognition;
  if(!Constructor){onError('이 브라우저는 음성 입력을 지원하지 않습니다. 직접 입력해 주세요.');return;}
  const recognition=new Constructor();
  recognition.lang='ko-KR';recognition.continuous=false;recognition.interimResults=true;
  let transcript='',done=false,stopping=false;
  let pause:ReturnType<typeof setTimeout>,deadline:ReturnType<typeof setTimeout>;
  function finish(error?:string){
   if(done)return;done=true;clearTimeout(pause);clearTimeout(deadline);session.current=null;
   setListening(false);setInterim('');
   if(transcript.trim())callbacks.current.onText(transcript.trim());
   else callbacks.current.onError(error||'인식된 말이 없습니다. 다시 말해 주세요.');
  }
  function stop(){
   if(done||stopping)return;stopping=true;clearTimeout(pause);clearTimeout(deadline);
   // Allow the engine to replace the interim transcript with its final result.
   deadline=setTimeout(()=>{finish();recognition.abort();},1500);
   try{recognition.stop();}catch{finish();}
  }
  function afterPause(delay:number){if(!stopping){clearTimeout(pause);pause=setTimeout(stop,delay);}}
  recognition.onspeechstart=()=>clearTimeout(pause);
  recognition.onspeechend=()=>afterPause(850);
  recognition.onresult=e=>{
   if(done)return;
   const results=Array.from(e.results);
   transcript=results.map(r=>r[0].transcript.trim()).filter(Boolean).join(' ');
   setInterim(transcript);
   afterPause(results.length&&results.every(r=>r.isFinal)?850:2000);
  };
  recognition.onend=()=>finish();
  recognition.onerror=e=>finish(e.error==='not-allowed'?'마이크 권한을 허용해 주세요.':'음성을 인식하지 못했습니다. 다시 말해 주세요.');
  session.current={stop,cancel:()=>{done=true;clearTimeout(pause);clearTimeout(deadline);session.current=null;recognition.abort();}};
  setListening(true);setInterim('');
  deadline=setTimeout(stop,55000);
  try{recognition.start();}catch{finish('마이크를 시작하지 못했습니다. 브라우저 권한을 확인해 주세요.');}
 };
 return {listening,interim,start,stop:()=>session.current?.stop()};
}
