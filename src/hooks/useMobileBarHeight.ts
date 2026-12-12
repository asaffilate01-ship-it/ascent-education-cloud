import {useLayoutEffect,useRef} from 'react';

// Public and authenticated bars can overlap briefly during route changes.
// Each mounted owner may only release its own reservation.
const reservations=new Map<HTMLElement,number>();
function syncReservation(){
 const root=document.documentElement;
 let height=0;
 for(const [node,value] of reservations){
  if(!node.isConnected){reservations.delete(node);continue;}
  height=Math.max(height,value);
 }
 if(height>0)root.style.setProperty('--mobile-tab-bar-height',height+'px');
 else root.style.removeProperty('--mobile-tab-bar-height');
}
/** Reserve measured height including safe areas and text-scale wrapping. */
export function useMobileBarHeight(visible:boolean){
 const ref=useRef<HTMLElement>(null);
 useLayoutEffect(()=>{
  const node=ref.current;if(!visible||!node)return;
  let active=true;
  const update=()=>{
   if(!active)return;
   const height=Math.ceil(node.getBoundingClientRect().height);
   reservations.set(node,Number.isFinite(height)?Math.max(0,height):0);
   syncReservation();
  };
  update();
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(update);
  observer?.observe(node);window.addEventListener('resize',update);
  return()=>{active=false;observer?.disconnect();window.removeEventListener('resize',update);reservations.delete(node);syncReservation()};
 },[visible]);
 return ref;
}
