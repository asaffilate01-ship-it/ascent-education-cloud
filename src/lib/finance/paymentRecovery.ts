type Row=Record<string,unknown>;
const exact=(v:unknown,keys:readonly string[]):v is Row=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const id=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
const stamp=(v:unknown):v is string=>typeof v==='string'&&v.length<=64&&Number.isFinite(Date.parse(v))&&/(Z|[+-]\d\d:\d\d)$/.test(v);
export type RecoveryScope={tenant:string;actor:string;role:'finance_officer'|'centre_director'};
export type RecoveryItem={id:string;invoice_id:string;provider:'stripe'|'adyen';mode:'test'|'live';status:'reserved'|'checkout_created';amount_minor:string;currency:'PKR';created_at:string;provider_expires_at:string|null};
export function readRecovery(raw:unknown,scope:RecoveryScope):RecoveryItem[]|null{
 if(!exact(raw,['version','tenant','actor','role','items'])||raw.version!=='unipathway-payment-recovery-v1'||raw.tenant!==scope.tenant||raw.actor!==scope.actor||raw.role!==scope.role||!Array.isArray(raw.items)||raw.items.length>51)return null;
 const seen=new Set<string>(),invoices=new Set<string>();
 for(const a of raw.items){
  if(!exact(a,['id','invoice_id','provider','mode','status','amount_minor','currency','created_at','provider_expires_at'])||!id(a.id)||seen.has(a.id)||!id(a.invoice_id)||invoices.has(a.invoice_id)||(a.provider!=='stripe'&&a.provider!=='adyen')||(a.mode!=='test'&&a.mode!=='live')||(a.status!=='reserved'&&a.status!=='checkout_created')||typeof a.amount_minor!=='string'||!(/^[1-9]\d{0,15}$/).test(a.amount_minor)||!Number.isSafeInteger(Number(a.amount_minor))||a.currency!=='PKR'||!stamp(a.created_at)||(a.status==='reserved'?a.provider_expires_at!==null:!stamp(a.provider_expires_at)))return null;
  seen.add(a.id);invoices.add(a.invoice_id);
 }
 return raw.items as RecoveryItem[];
}
export function recoveryReason(item:RecoveryItem,now:number){
 if(item.status==='reserved')return Date.parse(item.created_at)<=now-10*60000?'Uncertain checkout creation · provider review required':'Creation reserved · outcome not yet confirmed';
 return item.provider_expires_at&&Date.parse(item.provider_expires_at)<=now?'Link expired · terminal provider outcome required':'Bound checkout · reconcile provider outcome';
}
export function recoveryAmount(minor:string){
 const raw=minor.padStart(3,'0'),whole=raw.slice(0,-2);
 return 'PKR '+whole.replace(/\B(?=(\d{3})+(?!\d))/g,',')+'.'+raw.slice(-2);
}
