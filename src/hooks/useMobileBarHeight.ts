import {useLayoutEffect,useRef} from 'react';

/** Fixed tab bars may wrap under text scaling. Reserve their measured height,
 * including safe-area padding, instead of assuming a fixed 64px bar. */
export function useMobileBarHeight(visible:boolean){
 const ref=useRef<HTMLElement>(null);
 useLayoutEffect(()=>{
  const node=ref.current;if(!visible||!node)return;
  const root=document.documentElement;
  const update=()=>{
   const height=Math.ceil(node.getBoundingClientRect().height);
   if(height>0)root.style.setProperty('--mobile-tab-bar-height',height+'px');
   else root.style.removeProperty('--mobile-tab-bar-height');
  };
  update();
  const observer=typeof ResizeObserver==='undefined'?null:new ResizeObserver(update);
  observer?.observe(node);window.addEventListener('resize',update);
  return()=>{observer?.disconnect();window.removeEventListener('resize',update);root.style.removeProperty('--mobile-tab-bar-height')};
 },[visible]);
 return ref;
}
