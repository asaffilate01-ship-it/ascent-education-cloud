// @vitest-environment node
import {describe,it,expect} from 'vitest';
import {parseInboundEvents,verifyWebhookSignature,readWebhookBytes,MAX_WHATSAPP_BYTES} from '../../supabase/functions/_shared/unipathway-whatsapp-ingress';
import {parsePrivateInbox} from '@/lib/privateWhatsAppInbox';
const now=Date.parse('2026-12-08T12:00:00Z'),phone='1234567890';
const message={id:'wamid.synthetic',from:'923000001234',timestamp:String(now/1000),type:'text',text:{body:'Synthetic enquiry'}};
const fixture=(messages:unknown[],number=phone)=>({object:'whatsapp_business_account',entry:[{changes:[{field:'messages',value:{metadata:{phone_number_id:number},messages}}]}]});
describe('Signed WhatsApp private ingress contract',()=>{
 it('accepts only the configured number, recent text and opt-out',()=>{
  const rows=parseInboundEvents(fixture([message,{...message,id:'wamid.stop',text:{body:'STOP'}},{...message,type:'image'},{...message,timestamp:String(now/1000-8*86400)}]),phone,now);
  expect(rows).toHaveLength(2);expect(rows[1].kind).toBe('opt_out');expect(rows[1].body).toBe('Contact opt-out requested.');
  expect(parseInboundEvents(fixture([message],'99999999'),phone,now)).toEqual([]);
  expect(()=>parseInboundEvents(fixture(Array(101).fill(message)),phone,now)).toThrow();
 });
 it('verifies exact raw bytes and rejects changed content or missing HMAC',async()=>{
  const secret='synthetic-secret-not-live';
  const bytes=new TextEncoder().encode(JSON.stringify(fixture([message])));
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const signature='sha256='+Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,bytes)),n=>n.toString(16).padStart(2,'0')).join('');
  expect(await verifyWebhookSignature(bytes,signature,secret)).toBe(true);
  expect(await verifyWebhookSignature(new TextEncoder().encode('changed'),signature,secret)).toBe(false);
  expect(await verifyWebhookSignature(bytes,null,secret)).toBe(false);
  expect(await readWebhookBytes(new Request('https://example.invalid',{method:'POST',body:'hello'}))).toEqual(new TextEncoder().encode('hello'));
  await expect(readWebhookBytes(new Request('https://example.invalid',{method:'POST',body:'x'.repeat(MAX_WHATSAPP_BYTES+1)}))).rejects.toThrow();
 });
 it('fails closed on foreign, malformed, duplicated or unmasked inbox receipts',()=>{
  const scope={tenant:'centre',actor:'staff',role:'admissions_admin' as const};
  const item={id:'00000000-0000-4000-8000-000000000001',sender_suffix:'••••1234',kind:'text',body:'Synthetic enquiry',received_at:'2026-12-08T12:00:00Z',reviewed_at:null};
  const envelope={tenant:'centre',actor:'staff',role:'admissions_admin',enabled:true,items:[item]};
  expect(parsePrivateInbox(envelope,scope)?.items).toHaveLength(1);
  for(const bad of [{...envelope,tenant:'foreign'},{...envelope,actor:'other'},{...envelope,items:[item,item]},{...envelope,items:[{...item,sender_suffix:'923000001234'}]},{...envelope,items:[{...item,provider_id:'raw'}]},{...envelope,enabled:false}])expect(parsePrivateInbox(bad,scope)).toBeNull();
 });
});
