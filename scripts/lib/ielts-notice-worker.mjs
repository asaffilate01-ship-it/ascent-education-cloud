import { emailLogo } from '../../supabase/functions/_shared/email-brand.mjs';
const uuid=v=>typeof v==='string'&&/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(v);
const email=v=>typeof v==='string'&&v.length<=254&&/^[A-Za-z0-9.!#$%&*+/=?^_{}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,63}$/.test(v);
const kinds={booked:'Tutorial reservation recorded',cancelled:'Tutorial cancellation recorded',reminder:'Upcoming tutorial reminder',availability:'Tutorial availability update'};
export function noticeConfig(env){
 if(env.IELTS_NOTICE_SCAN_ENABLED!=='true')throw Error('IELTS notice scan not enabled');
 if(!uuid(env.UNIPATHWAY_TENANT_ID)||!env.SUPABASE_SERVICE_ROLE_KEY?.trim())throw Error('Verified tenant and database credentials required');
 try{const u=new URL(env.SUPABASE_URL);if(u.protocol!=='https:'||u.username||u.password||u.port||u.pathname!=='/'||u.search||u.hash)throw Error();}catch{throw Error('Verified HTTPS database origin required');}
 const send=env.IELTS_NOTICE_EMAIL_ENABLED==='true';
 if(send&&(!env.IELTS_NOTICE_RESEND_KEY?.trim()||!email(env.IELTS_NOTICE_FROM)||!env.IELTS_NOTICE_FROM.endsWith('@unipathway.pk')))throw Error('Approved Resend key and UniPathway sender required');
 return {tenant:env.UNIPATHWAY_TENANT_ID,send,from:env.IELTS_NOTICE_FROM};
}
export function readNoticeJob(value,tenant){
 if(!value||!uuid(value.id)||!uuid(value.lease)||value.tenant_id!==tenant||!Object.hasOwn(kinds,value.kind)||!email(value.recipient))throw Error('Invalid notice claim');
 return {id:value.id,lease:value.lease,tenant_id:tenant,kind:value.kind,recipient:value.recipient};
}
export async function sendNotice(fetcher,job,config,key){
 const n=readNoticeJob(job,config.tenant);
 if(!config.send||!key||!email(config.from)||!config.from.endsWith('@unipathway.pk'))throw Error('Email disabled');
 const text='There is a tutorial update in your private UniPathway IELTS workspace. Sign in at https://unipathway.pk/student/ielts or your staff dashboard to check the current status. This message does not confirm a Teams meeting or guarantee availability. Manage optional email notices in the IELTS workspace.';
 const response=await fetcher('https://api.resend.com/emails',{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'ielts-notice/'+n.id},body:JSON.stringify({from:config.from,to:[n.recipient],subject:'UniPathway | '+kinds[n.kind],text,html:'<div style="background:#fff;padding:24px;font:16px/1.6 Arial,sans-serif;color:#183554">'+emailLogo+'<h1 style="font-size:22px">IELTS tutorial update</h1><p>'+text+'</p></div>' })});
 if(!response.ok)throw Error('Provider receipt not confirmed');
 const data=await response.json();if(typeof data.id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(data.id))throw Error('Invalid provider receipt');
 return data.id;
}
