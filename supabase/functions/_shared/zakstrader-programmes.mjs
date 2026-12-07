// Server-side adapter only. Never import into a browser bundle.
export const PARTNER="unipathway";
export const ENDPOINT='https://uvseiopnzaihcdzzeduh.supabase.co/functions/v1/academy-programmes';
export const VERSION='zakstrader-programmes-v1';
const routes={foundation:'foundation',trading:'professional-trading',crypto:'specialist-crypto',energy:'specialist-energy',forex:'specialist-forex',derivatives:'specialist-derivatives',risk:'professional-risk',quant:'professional-quant',banking:'professional-banking',advanced:'advanced-multi-asset',complete:'all'};
const exact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const positive=x=>Number.isSafeInteger(x)&&x>0&&x<=10000000;
export function validateProgrammeManifest(x){
 if(!exact(x,['version','status','marketData','executionAuthority','accreditation','offers'])||x.version!==VERSION||x.status!=='draft-not-published'||x.marketData!=='synthetic'||x.executionAuthority!==false||x.accreditation!==false||!Array.isArray(x.offers)||x.offers.length!==11)return null;
 const seen=new Set();
 for(const c of x.offers){
  if(!exact(c,['id','title','programmeId','weeks','instructorHours','independentHours','fees'])||typeof c.id!=='string'||!Object.hasOwn(routes,c.id)||seen.has(c.id)||c.programmeId!==routes[c.id]||typeof c.title!=='string'||c.title.length<1||c.title.length>160||/[\u0000-\u001f]/.test(c.title)||![4,8,12,24,36].includes(c.weeks)||c.instructorHours!==c.weeks*4.5||c.independentHours!==c.weeks*2||!exact(c.fees,['PK','UK']))return null;
  for(const f of [c.fees.PK,c.fees.UK])if(!exact(f,['online','inClass'])||!positive(f.online)||!positive(f.inClass)||f.inClass<=f.online)return null;
  seen.add(c.id);
 }
 return {version:VERSION,status:'draft-not-published',marketData:'synthetic',executionAuthority:false,accreditation:false,offers:x.offers.map(c=>({id:c.id,title:c.title,programmeId:c.programmeId,weeks:c.weeks,instructorHours:c.instructorHours,independentHours:c.independentHours,fees:{PK:{online:c.fees.PK.online,inClass:c.fees.PK.inClass},UK:{online:c.fees.UK.online,inClass:c.fees.UK.inClass}}}))};
}
export async function fetchAcademyProgrammes(get,request=fetch){
 const key=get('ZAKSTRADER_PROGRAMMES_UNIPATHWAY_KEY');
 if(get('UNIPATHWAY_ZAKSTRADER_PROGRAMMES_ENABLED')!=='true'||typeof key!=='string'||! /^[a-f0-9]{64}$/.test(key))return {status:'disabled',manifest:null};
 try{
  const response=await request(ENDPOINT,{method:'GET',headers:{'X-Academy-Partner':PARTNER,'X-Academy-Catalog-Key':key,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(8000)});
  if(!response.ok||!response.body||!/^application\/json(?:;|$)/i.test(response.headers.get('Content-Type')||''))return {status:'unavailable',manifest:null};
  const reader=response.body.getReader();let count=0,body='';const decoder=new TextDecoder('utf-8',{fatal:true});
  try{while(true){const {done,value}=await reader.read();if(done)break;count+=value.byteLength;if(count>24000){await reader.cancel();return {status:'unavailable',manifest:null}}body+=decoder.decode(value,{stream:true})}body+=decoder.decode()}finally{reader.releaseLock()}
  const manifest=validateProgrammeManifest(JSON.parse(body));return manifest?{status:'draft-not-published',manifest}:{status:'unavailable',manifest:null};
 }catch{return {status:'unavailable',manifest:null}}
}
