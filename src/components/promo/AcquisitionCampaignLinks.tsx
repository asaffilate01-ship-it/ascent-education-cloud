import {useState} from 'react';
import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
import {acquisitionChannels,acquisitionLandingUrl,acquisitionProgrammes,campaignContact,type AcquisitionMarket,type AcquisitionChannel,type AcquisitionProgramme} from '@/lib/januaryCampaign';

export default function AcquisitionCampaignLinks(){
 const [market,setMarket]=useState<AcquisitionMarket>('pakistan');
 const [channel,setChannel]=useState<AcquisitionChannel>('facebook');
 const [programme,setProgramme]=useState<AcquisitionProgramme|undefined>();
 const [mode,setMode]=useState<'online'|'centre'|undefined>();
 const [notice,setNotice]=useState('');
 const path=acquisitionLandingUrl(market,channel,programme,mode);
 const url='https://'+campaignContact.website+path;
 async function copy(){
  try{await navigator.clipboard.writeText(url);setNotice('Campaign link copied.');}
  catch{setNotice('Copy unavailable. Select and copy the link manually.');}
 }
 return <section aria-labelledby="acquisition-link-title" className="mb-6 min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
  <div><h2 id="acquisition-link-title" className="text-lg font-bold">January student campaigns</h2><p className="mt-1 text-sm text-muted-foreground">Prepare separate Pakistan-wide and Jhelum landing links for approved advertising. The channel is a declared campaign hint, not verified attribution or a conversion measurement.</p></div>
  <div className="grid gap-3 sm:grid-cols-2">
   <label className="text-sm font-medium">Audience<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3" value={market} onChange={e=>{setMarket(e.target.value==='jhelum'?'jhelum':'pakistan');setMode(undefined);setNotice('');}}><option value="pakistan">Pakistan-wide online</option><option value="jhelum">Jhelum in-class and online</option></select></label>
   <label className="text-sm font-medium">Advertising channel<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3 capitalize" value={channel} onChange={e=>{const chosen=acquisitionChannels.find(c=>c===e.target.value);if(chosen){setChannel(chosen);setNotice('');}}}>{acquisitionChannels.map(c=><option key={c} value={c}>{c}</option>)}</select></label>
   <label className="text-sm font-medium">Programme<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3" value={programme||''} onChange={e=>{setProgramme(acquisitionProgrammes.find(p=>p.id===e.target.value)?.id);setNotice('');}}><option value="">All programmes</option>{acquisitionProgrammes.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
   {market==='jhelum'&&<label className="text-sm font-medium">Delivery preference<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3" value={mode||''} onChange={e=>{setMode(e.target.value==='centre'?'centre':e.target.value==='online'?'online':undefined);setNotice('');}}><option value="">Let the visitor choose</option><option value="centre">In class</option><option value="online">Online</option></select></label>}
  </div>
  <label className="block text-sm font-medium">Campaign link<input readOnly value={url} className="mt-1 block min-h-11 w-full rounded-lg border bg-secondary px-3 text-sm" onFocus={e=>e.currentTarget.select()}/></label>
  <div className="flex flex-wrap gap-2"><Button type="button" onClick={()=>void copy()}>Copy campaign link</Button><Button variant="outline" asChild><Link to={path}>Preview landing page</Link></Button></div>
  {notice&&<p role="status" className="text-sm">{notice}</p>}
  <p className="text-xs text-muted-foreground">No advertising account, spend, tracking pixel or automatic publishing is activated by these links.</p>
 </section>;
}
