// Payment channel catalogue shared by the production fee UI and the offline training academy.
export const paymentChannels=[
 {id:'stripe',label:'Stripe',group:'card',detail:'Provider-hosted card checkout; confirmed ledger receipt required.'},
 {id:'adyen',label:'Adyen',group:'card',detail:'Hosted Pay by Link / approved acquiring setup; authorisation is not settlement.'},
 {id:'raast',label:'Raast',group:'local',detail:'Merchant QR, IBAN or Request to Pay through an approved bank or payment provider.'},
 {id:'bank_transfer',label:'Bank transfer',group:'local',detail:'Institution-verified bank instructions and matched bank reference.'},
 {id:'jazzcash',label:'JazzCash',group:'local',detail:'Approved merchant gateway or reconciled local collection.'},
 {id:'easypaisa',label:'Easypaisa',group:'local',detail:'Approved merchant gateway or reconciled local collection.'},
 {id:'nayapay',label:'NayaPay',group:'local',detail:'Approved transfer or merchant arrangement.'},
 {id:'sadapay',label:'SadaPay',group:'local',detail:'Approved transfer or merchant arrangement.'},
 {id:'bank_alfalah',label:'Bank Alfalah',group:'local',detail:'Approved bank/acquiring arrangement.'},
] as const;
export type PaymentChannel=typeof paymentChannels[number]['id'];
export const paymentChannel=(value:unknown)=>paymentChannels.find(p=>p.id===value);
export const isCardChannel=(value:unknown)=>paymentChannel(value)?.group==='card';
/** Provider URLs are validated, never assembled from browser input. */
export function approvedCheckoutUrl(provider:unknown,value:unknown,mode:'test'|'live'='live'):string|null{
 if(typeof value!=='string'||value.length>4096)return null;
 try{
  const u=new URL(value);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.pathname==='/')return null;
  if(provider==='stripe'&&u.hostname==='checkout.stripe.com')return u.href;
  if(provider==='adyen'&&!u.hash&&u.hostname===(mode==='test'?'test.adyen.link':'adyen.link'))return u.href;
  return null;
 }catch{return null;}
}
