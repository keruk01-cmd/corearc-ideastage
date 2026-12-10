import {MOUSE} from 'three';

// Rhino Windows navigation; middle button uses Rhino's Manipulate View / Pan profile.
export function navigationAction(button,mode,{ctrlKey=false,metaKey=false,shiftKey=false,altKey=false}={}){
 const ctrl=ctrlKey||metaKey;
 if(button===0)return null;
 if(button===1)return ctrl?'zoom':shiftKey||altKey?'rotate':'pan';
 if(button===2){if(ctrl&&shiftKey)return 'rotate';if(ctrl)return 'zoom';if(shiftKey)return 'pan';return mode==='iso'||mode==='perspective'||mode==='two-point'?'rotate':'pan';}
 return null;
}
export function orbitMouseAction(action,event){
 if(action===null)return null;
 if(action==='zoom')return MOUSE.DOLLY;
 // OrbitControls internally swaps rotate/pan for Shift/Ctrl. Compensate here.
 const swap=event.ctrlKey||event.metaKey||event.shiftKey;
 return (action==='rotate')!==!!swap?MOUSE.ROTATE:MOUSE.PAN;
}
