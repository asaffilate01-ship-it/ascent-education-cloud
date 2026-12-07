// Server-only academic catalogue consumer. No automatic scheduling, roster or grade writes.
import {validateProgrammeManifest} from './zakstrader-programmes.mjs';
export const ENDPOINT='https://uvseiopnzaihcdzzeduh.supabase.co/functions/v1/academy-scheme-of-work';
export const PARTNER="unipathway";
const plain=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,k)=>plain(x)&&Object.keys(x).length===k.length&&k.every(v=>Object.hasOwn(x,v));
const string=(x,max)=>typeof x==='string'&&x.length>=1&&x.length<=max&&!/[\u0000-\u001f\u007f]/.test(x);
const units=['ethics','accounting','math','macro','equity','microstructure','fx','crypto','commodities','energy','bonds','derivatives','valuation','comps','ma','lbo','capital','restructuring','portfolio','risk','performance','quant','ai','capstone','crypto-book','crypto-custody','crypto-funding','energy-oil','energy-curve','energy-power'];
const roles=['Lead financial markets tutor','Crypto specialist','Energy specialist','Derivatives and risk tutor','Investment banking tutor','Quant and AI tutor'];
const labs=['Learn','Trading lab','Global floor','Contracts','Modelling','Analyst bank','Deal lab','Portfolio risk'];
const weights={risk:25,research:20,execution:15,knowledge:15,journal:10,ethics:10,outcome:5};
const durations={foundation:4,trading:12,crypto:8,energy:8,forex:8,derivatives:8,risk:8,quant:12,banking:12,advanced:24,complete:36};
export function validateScheme(x){
 if(!exact(x,['version','planVersion','rubricVersion','status','provider','executionAuthority','officialGrade','accreditation','sessionCount','courses','rubric'])||x.version!=='zakstrader-scheme-of-work-v1'||x.planVersion!=='zakstrader-delivery-plan-v1'||x.rubricVersion!=='zakstrader-tutor-rubric-v1'||x.status!=='draft-not-published'||x.provider!=='zakstrader-academy'||x.executionAuthority!==false||x.officialGrade!==false||x.accreditation!==false||x.sessionCount!==420||!Array.isArray(x.courses)||x.courses.length!==11||!Array.isArray(x.rubric)||x.rubric.length!==7)return null;
 const offers=[];
 let count=0;const seen=new Set();
 for(const c of x.courses){
  if(!exact(c,['id','title','programmeId','durationWeeks','contactHours','independentHours','fees','weeks','capstone'])||typeof c.id!=='string'||!Object.hasOwn(durations,c.id)||seen.has(c.id)||c.durationWeeks!==durations[c.id]||!Array.isArray(c.weeks)||c.weeks.length!==c.durationWeeks||!exact(c.capstone,['title','task','evidence'])||!string(c.capstone.title,200)||!string(c.capstone.task,1500)||!Array.isArray(c.capstone.evidence)||c.capstone.evidence.length<3||c.capstone.evidence.length>10||!c.capstone.evidence.every(e=>string(e,500)))return null;
  for(let i=0;i<c.weeks.length;i++){const w=c.weeks[i];if(!exact(w,['week','theme','sessions'])||w.week!==i+1||!string(w.theme,200)||!Array.isArray(w.sessions)||w.sessions.length!==3)return null;
   for(let j=0;j<3;j++){const s=w.sessions[j];if(!exact(s,['id','session','moduleId','tutorRole','lab','durationMinutes','activity'])||s.id!==c.id+'-w'+(i+1)+'-s'+(j+1)||s.session!==j+1||!units.includes(s.moduleId)||!roles.includes(s.tutorRole)||!labs.includes(s.lab)||s.durationMinutes!==90||s.activity!==['concept','guided','applied'][j])return null;count++;}
  }
  seen.add(c.id);offers.push({id:c.id,title:c.title,programmeId:c.programmeId,weeks:c.durationWeeks,instructorHours:c.contactHours,independentHours:c.independentHours,fees:c.fees});
 }
 if(count!==420||!validateProgrammeManifest({version:'zakstrader-programmes-v1',status:'draft-not-published',marketData:'synthetic',executionAuthority:false,accreditation:false,offers}))return null;
 const rubricSeen=new Set();for(const c of x.rubric){if(!exact(c,['id','label','weight','requirement'])||typeof c.id!=='string'||!Object.hasOwn(weights,c.id)||rubricSeen.has(c.id)||c.weight!==weights[c.id]||!string(c.label,100)||!string(c.requirement,1000))return null;rubricSeen.add(c.id);}
 return x;
}
export async function fetchAcademyScheme(get,request=fetch){
 if(typeof window!=='undefined'||get('UNIPATHWAY_ZAKSTRADER_PROGRAMMES_ENABLED')!=='true'||get('UNIPATHWAY_ZAKSTRADER_SCHEME_ENABLED')!=='true')return {status:'disabled',scheme:null};
 const key=get('ZAKSTRADER_PROGRAMMES_UNIPATHWAY_KEY');
 if(typeof key!=='string'||! /^[a-f0-9]{64}$/.test(key)||key===get('ZAKSTRADER_TEAMS_SYNC_UNIPATHWAY_KEY')||key===get('ZAKSTRADER_EDUCATION_SHARED_SECRET'))return {status:'disabled',scheme:null};
 try{
  const response=await request(ENDPOINT,{method:'GET',headers:{'X-Academy-Partner':PARTNER,'X-Academy-Catalog-Key':key,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(8000)});
  if(!response.ok||!response.body||!/^application\/json(?:;|$)/i.test(response.headers.get('Content-Type')||''))return {status:'unavailable',scheme:null};
  const reader=response.body.getReader();const decoder=new TextDecoder('utf-8',{fatal:true});let size=0,raw='';
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>262144){await reader.cancel();return {status:'unavailable',scheme:null};}raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();}finally{reader.releaseLock();}
  const scheme=validateScheme(JSON.parse(raw));return scheme?{status:'draft-not-published',scheme}:{status:'unavailable',scheme:null};
 }catch{return {status:'unavailable',scheme:null}}
}
