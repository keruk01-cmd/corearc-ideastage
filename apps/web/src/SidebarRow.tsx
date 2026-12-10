import {useEffect,useRef,useState,type PointerEvent,type ReactNode} from 'react';
export type Destination={group:string;chat?:string};
type Props={row:string;group:string;chat?:string;open:boolean;reveal:(open:boolean)=>void;disabled:boolean;remove:()=>void;move:(to:Destination)=>void;children:ReactNode};

export default function SidebarRow({row,group,chat,open,reveal,disabled,remove,move,children}:Props){
 const ref=useRef<HTMLDivElement>(null);
 const gesture=useRef<{x:number;y:number;scroll:number;mode:'pending'|'swipe'|'scroll'|'drag';timer:number;id:number}|null>(null);
 const [offset,setOffset]=useState<number|null>(null),[dragging,setDragging]=useState(false);
 const suppress=useRef(false),highlight=useRef<HTMLElement|null>(null);
 function clear(){
  clearTimeout(gesture.current?.timer);gesture.current=null;
  highlight.current?.removeAttribute('data-drop');highlight.current=null;
 }
 useEffect(()=>()=>clear(),[]);
 function destination(x:number,y:number){
  return document.elementFromPoint(x,y)?.closest<HTMLElement>('[data-destination]');
 }
 function down(e:PointerEvent<HTMLDivElement>){
  if(disabled||!e.isPrimary||e.button!==0||!(e.target as HTMLElement).closest('[data-row-name]'))return;
  suppress.current=false;
  const list=ref.current!.closest('.recent-chats')!;
  const g={x:e.clientX,y:e.clientY,scroll:list.scrollTop,mode:'pending' as 'pending'|'swipe'|'scroll'|'drag',timer:0,id:e.pointerId};
  gesture.current=g;
  g.timer=window.setTimeout(()=>{g.mode='drag';setDragging(true);suppress.current=true;reveal(false);},340);
  (e.target as HTMLElement).closest('button')?.setPointerCapture(e.pointerId);
 }
 function motion(e:PointerEvent<HTMLDivElement>){
  const g=gesture.current;if(!g||g.id!==e.pointerId)return;
  const dx=e.clientX-g.x,dy=e.clientY-g.y;
  const list=ref.current!.closest('.recent-chats')!;
  if(g.mode==='pending'&&Math.max(Math.abs(dx),Math.abs(dy))>7){
   clearTimeout(g.timer);g.mode=Math.abs(dx)>Math.abs(dy)?'swipe':'scroll';suppress.current=true;
  }
  if(g.mode==='scroll')list.scrollTop=g.scroll-dy;
  if(g.mode==='swipe')setOffset(Math.max(-68,Math.min(0,(open?-68:0)+dx)));
  if(g.mode==='drag'){
   const rect=list.getBoundingClientRect();
   if(e.clientY<rect.top+28)list.scrollTop-=10;
   if(e.clientY>rect.bottom-28)list.scrollTop+=10;
   const next=destination(e.clientX,e.clientY);
   highlight.current?.removeAttribute('data-drop');highlight.current=next||null;
   if(next&&next!==ref.current)next.setAttribute('data-drop','true');
  }
 }
 function end(e:PointerEvent<HTMLDivElement>,cancel=false){
  const g=gesture.current;if(!g||g.id!==e.pointerId)return;
  if(!cancel&&g.mode==='drag'){
   const to=destination(e.clientX,e.clientY);
   if(to&&to!==ref.current)move({group:to.dataset.group||'',chat:to.dataset.chat});
  }else if(!cancel&&g.mode==='swipe')reveal((open?-68:0)+e.clientX-g.x < -30);
  clear();setOffset(null);setDragging(false);
 }
 return <div ref={ref} className={'sidebar-row'+(group&&chat?' project-child':'')} data-destination="" data-group={group} data-chat={chat} data-dragging={dragging||undefined}
  onPointerDown={down} onPointerMove={motion} onPointerUp={e=>end(e)} onPointerCancel={e=>end(e,true)}
  onContextMenu={e=>e.preventDefault()} onKeyDown={e=>{if(!disabled&&e.key==='Delete')reveal(true);if(e.key==='Escape')reveal(false);}}>
  {(open||offset!==null)&&<button className="delete-row" aria-label="삭제" tabIndex={open?0:-1} onClick={remove}>삭제</button>}
  <div className="sidebar-row-content" style={{transform:'translateX('+(offset??(open?-68:0))+'px)',transition:offset===null?undefined:'none'}}
   onClickCapture={e=>{if(suppress.current||open){e.preventDefault();e.stopPropagation();if(!suppress.current)reveal(false);suppress.current=false;}}}
   onPointerDownCapture={()=>{suppress.current=false;}} data-row={row}>{children}</div>
 </div>;
}
