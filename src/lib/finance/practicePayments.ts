import {paymentChannel,type PaymentChannel} from './paymentChannels';
import {paymentMinorUnits} from './paymentReceipt';
import type {UserRole} from '@/types/platform';

export type PracticeInvoice={id:string;label:string;total:number;student:number;guardian:number;sponsor:number};
export type PracticeReceipt={id:string;invoiceId:string;payer:'student'|'guardian'|'sponsor';channel:PaymentChannel;minor:number;status:'pending'|'authorised'|'verified'|'rejected';revision:number};
export type PracticeRefund={id:string;receiptId:string;minor:number;status:'requested'|'reviewed'|'approved'|'completed'|'rejected';revision:number};
export type PracticePaymentState={invoices:readonly PracticeInvoice[];receipts:readonly PracticeReceipt[];nextInvoice:number;nextReceipt:number;refunds:readonly PracticeRefund[];nextRefund:number};
export const newPracticePayments=():PracticePaymentState=>({invoices:[
 {id:'DEMO-INV-001',label:'Tuition',total:450000,student:450000,guardian:0,sponsor:0},
 {id:'DEMO-INV-002',label:'IELTS',total:1800000,student:1000000,guardian:500000,sponsor:300000},
 {id:'DEMO-INV-003',label:'Technology',total:2200000,student:1100000,guardian:0,sponsor:1100000},
],receipts:[],nextInvoice:4,nextReceipt:1,refunds:[],nextRefund:1});
export function practiceBalance(state:PracticePaymentState,invoice:PracticeInvoice,payer:PracticeReceipt['payer']){
 const own=state.receipts.filter(r=>r.invoiceId===invoice.id&&r.payer===payer);
 const verified=own.filter(r=>r.status==='verified').reduce((n,r)=>n+r.minor,0)-state.refunds.filter(r=>r.status==='completed'&&own.some(receipt=>receipt.id===r.receiptId)).reduce((n,r)=>n+r.minor,0);
 const pending=own.filter(r=>r.status==='pending'||r.status==='authorised').reduce((n,r)=>n+r.minor,0);
 return {allocated:invoice[payer],verified,pending,due:invoice[payer]-verified,available:invoice[payer]-verified-pending};
}
export function practiceRefundAvailable(state:PracticePaymentState,receipt:PracticeReceipt){
 if(receipt.status!=='verified')return 0;
 return receipt.minor-state.refunds.filter(r=>r.receiptId===receipt.id&&r.status!=='rejected').reduce((n,r)=>n+r.minor,0);
}
const payerRole=(payer:PracticeReceipt['payer']):UserRole=>payer==='student'?'student':payer==='guardian'?'parent_guardian':'finance_officer';
export type PracticePaymentCommand=
 |{kind:'add_invoice';role:UserRole}
 |{kind:'submit';role:UserRole;invoiceId:string;channel:PaymentChannel;amount:string;payer:PracticeReceipt['payer']}
 |{kind:'authorise'|'verify'|'reject';role:UserRole;receiptId:string;revision:number}
 |{kind:'request_refund';role:UserRole;receiptId:string;amount:string}
 |{kind:'review_refund'|'approve_refund'|'complete_refund'|'reject_refund';role:UserRole;refundId:string;revision:number};
export function applyPracticePayment(state:PracticePaymentState,command:PracticePaymentCommand):{state:PracticePaymentState;ok:boolean;message:string}{
 const no=(message:string)=>({state,ok:false,message});
 if(command.kind==='add_invoice'){
  if(command.role!=='finance_officer'||state.invoices.length>=12)return no('Finance practice invoice limit or role restriction.');
  const invoice={id:'DEMO-INV-'+String(state.nextInvoice).padStart(3,'0'),label:'Additional practice course',total:1800000,student:900000,guardian:450000,sponsor:450000};
  return {state:{...state,invoices:[...state.invoices,invoice],nextInvoice:state.nextInvoice+1},ok:true,message:'Created fictional split-payer invoice.'};
 }
 if(command.kind==='submit'){
  const invoice=state.invoices.find(i=>i.id===command.invoiceId);
  const channel=paymentChannel(command.channel),minor=paymentMinorUnits(command.amount.trim());
  const actor=command.payer==='guardian'?'parent_guardian':command.payer==='sponsor'?'finance_officer':command.payer==='student'?'student':null;
  if(!invoice||!channel||!actor||command.role!==actor||minor===null||minor<=0||state.receipts.length>=100)return no('Choose your allocated practice share, an amount and an available fictional channel.');
  const balance=practiceBalance(state,invoice,command.payer);
  if(minor>balance.available)return no('Amount exceeds the unreserved share. Review existing pending receipts.');
  const receipt:PracticeReceipt={id:'DEMO-PAY-'+String(state.nextReceipt).padStart(3,'0'),invoiceId:invoice.id,payer:command.payer,channel:channel.id,minor,status:'pending',revision:0};
  return {state:{...state,receipts:[receipt,...state.receipts],nextReceipt:state.nextReceipt+1},ok:true,message:receipt.id+' submitted. Not settled.'};
 }
 if(command.kind==='request_refund'){
  const receipt=state.receipts.find(r=>r.id===command.receiptId);
  const minor=paymentMinorUnits(command.amount.trim());
  if(!receipt||command.role!==payerRole(receipt.payer)||minor===null||minor<=0||minor>practiceRefundAvailable(state,receipt)||state.refunds.length>=100)return no('Choose a verified practice receipt belonging to your role and an available refund amount.');
  if(state.refunds.some(r=>r.receiptId===receipt.id&&['requested','reviewed','approved'].includes(r.status)))return no('Complete or reject the existing refund request first.');
  const refund:PracticeRefund={id:'DEMO-REF-'+String(state.nextRefund).padStart(3,'0'),receiptId:receipt.id,minor,status:'requested',revision:0};
  return {state:{...state,refunds:[refund,...state.refunds],nextRefund:state.nextRefund+1},ok:true,message:refund.id+' requested. No money returned.'};
 }
 if(command.kind==='review_refund'||command.kind==='approve_refund'||command.kind==='complete_refund'||command.kind==='reject_refund'){
  const refund=state.refunds.find(r=>r.id===command.refundId);
  if(!refund||refund.revision!==command.revision)return no('Current practice refund revision required.');
  let status:PracticeRefund['status']|null=null;
  if(command.kind==='review_refund'&&command.role==='finance_officer'&&refund.status==='requested')status='reviewed';
  if(command.kind==='approve_refund'&&command.role==='centre_director'&&refund.status==='reviewed')status='approved';
  if(command.kind==='complete_refund'&&command.role==='finance_officer'&&refund.status==='approved')status='completed';
  if(command.kind==='reject_refund'&&((command.role==='finance_officer'&&refund.status==='requested')||(command.role==='centre_director'&&refund.status==='reviewed')))status='rejected';
  if(!status)return no('This refund action requires the current reviewer and stage.');
  const next:PracticeRefund={...refund,status,revision:refund.revision+1};
  return {state:{...state,refunds:state.refunds.map(r=>r.id===refund.id?next:r)},ok:true,message:refund.id+' · '+status+' (practice only).'};
 }
 if(!('receiptId' in command))return no('Unknown practice command.');
 const receipt=state.receipts.find(r=>r.id===command.receiptId);
 if(command.role!=='finance_officer'||!receipt||receipt.revision!==command.revision||!['pending','authorised'].includes(receipt.status))return no('Current finance role and receipt revision required.');
 const card=paymentChannel(receipt.channel)?.group==='card';
 if(command.kind==='authorise'&&(!card||receipt.status!=='pending'))return no('Only a pending fictional card receipt can be authorised.');
 if(command.kind==='verify'&&card&&receipt.status!=='authorised')return no('Record fictional card authorisation before simulated settlement review.');
 const status:PracticeReceipt['status']=command.kind==='authorise'?'authorised':command.kind==='verify'?'verified':'rejected';
 return {state:{...state,receipts:state.receipts.map(r=>r.id===receipt.id?{...r,status,revision:r.revision+1}:r)},ok:true,message:receipt.id+' · '+status+' (practice only).'};
}
