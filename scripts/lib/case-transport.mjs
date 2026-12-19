import {createHmac,randomUUID} from 'node:crypto';
import {hostedMailConfig,smtpMessage} from './comms-imap.mjs';

export async function deliverCaseMail(account,env,createTransport,send=fetch){
 if(env.UNIPATHWAY_CASE_SEND_ENABLED!=='true')return;
 const sender=account.address;
 if(!['jobs@unipathway.pk','admin@unipathway.pk'].includes(sender))return;
 const secret=env.UNIPATHWAY_CASE_SEND_SECRET;
 if(!secret||!/^[a-f0-9]{64}$/i.test(secret)||secret===env.UNIPATHWAY_ARCHIVE_SECRET)throw Error('Separate case signing secret required');
 const settings=hostedMailConfig({...account,provider:'fasthosts'},sender);
 const post=async(action,id=null)=>{
  const time=String(Date.now()),body=JSON.stringify({sender,action,id,documents:true,nonce:randomUUID()});
  const mac=createHmac('sha256',secret).update('case-send-v1.'+time+'.'+body).digest('hex');
  const r=await send('https://sthrhcmjypwuorlbscfw.supabase.co/functions/v1/unipathway-case-transport',{
   method:'POST',body,signal:AbortSignal.timeout(25000),redirect:'error',
   headers:{'content-type':'application/json','x-case-time':time,'x-case-mac':mac}});
  if(r.status!==200)throw Error('Case transport unavailable');
  return r.json();
 };
 const job=await post('claim');
 if(job.idle===true)return;
 if(job.sender!==sender||typeof job.recipient!=='string'||!/^[a-z0-9._+-]+@[a-z0-9.-]+[.][a-z]{2,}$/i.test(job.recipient)||
 !/^[a-f0-9-]{36}$/i.test(job.id)||typeof job.subject!=='string'||/[\r\n]/.test(job.subject)||typeof job.body!=='string')throw Error('Review case envelope');
 const smtp=createTransport(settings.smtp);
 let state='unknown';
 try{
  const envelope=smtpMessage({mailbox:{address:sender},message:{from_address:sender,to_addresses:[job.recipient],id:job.id,body_text:job.body},subject:job.subject});
  if(job.enclosure!=null){
   const {name,data}=job.enclosure;
   if(typeof name!=='string'||!/^[a-zA-Z0-9 _-]{1,90}\.(pdf|jpg|jpeg|png)$/.test(name)||typeof data!=='string'||data.length>1398104)throw Error('Invalid document');
   const content=Buffer.from(data,'base64');
   const [contentType,signature]=name.endsWith('.pdf')?['application/pdf','255044462d']:name.endsWith('.png')?['image/png','89504e470d0a1a0a']:['image/jpeg','ffd8ff'];
   if(content.length>1048576||content.toString('base64')!==data||!content.subarray(0,8).toString('hex').startsWith(signature))throw Error('Invalid content');
   envelope.attachments=[{filename:name,content,contentType}];
  }
  const receipt=await smtp.sendMail(envelope);
  if(receipt.accepted?.length===1&&receipt.rejected?.length===0)state='accepted';
 }catch{ /* Uncertain deliveries require manual reconciliation. */ }
 finally{smtp.close()}
 if((await post(state,job.id)).recorded!==true||state==='unknown')throw Error('Check case delivery');
}
