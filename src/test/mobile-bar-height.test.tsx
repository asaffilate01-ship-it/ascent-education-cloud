import {afterEach,describe,it,expect,vi} from 'vitest';
import {cleanup,render} from '@testing-library/react';
import {useMobileBarHeight} from '@/hooks/useMobileBarHeight';
function Bar({label,height}:{label:string;height:number}){
 const ref=useMobileBarHeight(true);
 return <nav ref={ref} aria-label={label} data-height={height}/>;
}
const height=()=>document.documentElement.style.getPropertyValue('--mobile-tab-bar-height');
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();document.documentElement.style.removeProperty('--mobile-tab-bar-height')});
describe('shared mobile safe-area reservation',()=>{
 it('preserves the new bar when an earlier bar unmounts and ignores a stale observer callback',()=>{
  const callbacks:Array<()=>void>=[];
  vi.stubGlobal('ResizeObserver',class{
   constructor(cb:()=>void){callbacks.push(cb)}
   observe(){}
   disconnect(){}
  });
  vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(this:HTMLElement){
   const h=Number(this.dataset.height||0);
   return {x:0,y:0,width:320,height:h,top:0,right:320,bottom:h,left:0,toJSON:()=>({})} as DOMRect;
  });
  const first=render(<Bar label="Public" height={72}/>);
  expect(height()).toBe('72px');
  const second=render(<Bar label="Workspace" height={118}/>);
  expect(height()).toBe('118px');
  first.unmount();
  expect(height()).toBe('118px');
  callbacks[0]();
  expect(height()).toBe('118px');
  second.unmount();
  expect(height()).toBe('');
 });
});
