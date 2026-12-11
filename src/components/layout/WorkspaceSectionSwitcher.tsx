import {useEffect,useState,type ReactNode} from 'react';
import {ChevronDown} from 'lucide-react';

export type WorkspaceSectionOption={id:string;label:string;description?:string};
/** Section navigation, not an entitlement boundary. Parent renders only
 * authorised sections. Panels mount on first visit and then retain draft state. */
export function WorkspaceSectionSwitcher({id,label,items,active,onChange}:{id:string;label:string;items:readonly WorkspaceSectionOption[];active:string;onChange:(id:string)=>void}){
 const selected=items.find(item=>item.id===active);
 if(!selected)return null;
 return <div className="rounded-2xl border border-border/70 bg-card p-3 sm:p-4 shadow-sm">
  <div className="flex flex-wrap items-center justify-between gap-2">
   <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-primary">{label}</p><h2 className="mt-1 text-lg font-semibold tracking-tight">{selected.label}</h2>{selected.description&&<p className="mt-1 text-sm text-muted-foreground">{selected.description}</p>}</div>
   <span className="rounded-lg border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">{items.findIndex(item=>item.id===active)+1} / {items.length}</span>
  </div>
  <label className="relative mt-3 block md:hidden"><span className="sr-only">{label}</span><select className="min-h-12 w-full appearance-none rounded-xl border bg-background py-2 pl-3 pr-10 font-medium text-foreground" value={active} onChange={e=>{if(items.some(item=>item.id===e.target.value))onChange(e.target.value)}}>{items.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select><ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/></label>
  <nav aria-label={label} className="mt-3 hidden flex-wrap gap-2 md:flex">{items.map(item=><button type="button" key={item.id} aria-current={active===item.id?'location':undefined} aria-controls={id+'-'+item.id} onClick={()=>onChange(item.id)} className={'min-h-11 rounded-xl border px-3 py-2 text-sm font-medium transition-colors '+(active===item.id?'border-primary bg-primary text-primary-foreground':'bg-background text-foreground hover:border-primary/40 hover:bg-accent')}>{item.label}</button>)}</nav>
 </div>;
}
export function WorkspaceSectionPanel({id,active,children}:{id:string;active:boolean;children:ReactNode}){
 const [visited,setVisited]=useState(active);
 useEffect(()=>{if(active)setVisited(true)},[active]);
 // Do not fetch protected data or mount expensive dashboards in sections
 // the user has never opened. Keep visited panels mounted for draft recovery.
 return <div id={id} hidden={!active} className={active?'space-y-5':undefined}>{(active||visited)?children:null}</div>;
}
