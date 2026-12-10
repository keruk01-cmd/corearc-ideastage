import { useEffect, useState } from 'react';
import { Share, PlusSquare, X, Check, Copy, Smartphone, Monitor } from 'lucide-react';
export function isStandalone(){return window.matchMedia('(display-mode: standalone)').matches || !!(navigator as Navigator & {standalone?:boolean}).standalone;}
export function isIPad(){return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);}
export default function Install({close}:{close:()=>void}){
  const [copied,setCopied]=useState(false);
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==='Escape')close();};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[close]);
  const copy=async()=>{try{await navigator.clipboard.writeText(new URL(import.meta.env.BASE_URL,location.origin).href);setCopied(true);}catch{setCopied(false);}};
  return <div className="modal-backdrop" onClick={close}><section className="install-modal" role="dialog" aria-modal="true" aria-labelledby="install-title" onClick={e=>e.stopPropagation()}>
    <button className="icon-button modal-close" aria-label="설치 안내 닫기" onClick={close}><X size={20}/></button>
    <div className="install-art"><div className="home-grid"><div/><div/><div/><div className="app-icon"><img src={import.meta.env.BASE_URL+'icons/icon-192.png'} alt="IDEATION STUDIO 앱 아이콘"/><span>Ideation</span></div><div/><div/></div><span className="install-tag"><Smartphone size={14}/> YOUR IDEAS, ONE TAP AWAY</span></div>
    <div className="install-copy"><span className="eyebrow">INSTALL IDEATION STUDIO</span><h2 id="install-title">아이디어를<br/>홈 화면 가까이에.</h2><p>처음 한 번만 추가하세요.<br/>다음부터는 아이콘 하나로 작업실이 열립니다.</p>
    {isStandalone()?<div className="success-box"><Check size={18}/>이미 앱 모드로 실행 중입니다.</div>:<>
      <ol className="install-steps"><li><Share/><div><strong>Safari의 공유 버튼</strong><span>주소창 옆 공유 아이콘을 눌러 주세요.</span></div></li><li><PlusSquare/><div><strong>홈 화면에 추가</strong><span>목록에 없다면 ‘더 보기’를 확인해 주세요.</span></div></li><li><Check/><div><strong>‘웹 앱으로 열기’ 확인 후 추가</strong><span>홈 화면의 Ideation 아이콘으로 실행하세요.</span></div></li></ol>
      {!isIPad()&&<div className="desktop-note"><Monitor size={16}/><span>iPad Safari에서 아래 주소를 열어 주세요.</span></div>}
      <button className="copy-address" onClick={copy}><span>{location.host}</span>{copied?<Check size={17}/>:<Copy size={17}/>}<span className="sr-only">주소 복사</span></button>
      <p className="fine">Safari 버전에 따라 메뉴 위치가 다를 수 있습니다. 웹페이지에서는 설치 메뉴를 자동으로 열 수 없습니다.</p>
    </>}
    <button className="primary wide" onClick={close}>{isStandalone()?'작업실로 돌아가기':'먼저 둘러보기'}</button></div>
  </section></div>;
}
