import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

/** Actual SQL against the fresh historical schema, no hosted payment calls. */
export async function verifyPaymentAttempts(db){
 const id=n=>'d4200000-0000-4000-8000-'+String(n).padStart(12,'0');
 const [tenant,other,student,peer,invoice,drift,funded,pending,expiry,close,finance]=Array.from({length:11},(_,i)=>id(i+1));
 await db.exec(readFileSync('scripts/activation/unipathway-payment-attempts-forward.sql','utf8'));
 let checks=0,phase='seed';
 const ok=(value,message)=>{assert.ok(value,message);checks++;};
 const denied=async operation=>{
  await db.exec('SAVEPOINT denied');
  await assert.rejects(operation);
  await db.exec('ROLLBACK TO SAVEPOINT denied; RELEASE SAVEPOINT denied');checks++;
 };
 const rpc=async(sql,args=[])=>(await db.query(sql,args)).rows[0]?.value;
 const reserve=(p=invoice,provider='stripe',mode='test',amount=10000,t=tenant,s=student)=>rpc('select public.reserve_unipathway_invoice_payment($1,$2,$3,$4,$5,$6) value',[p,t,s,provider,mode,amount]);
 const expiration=new Date(Date.now()+3600000).toISOString();
 const bind=(a,provider='stripe',mode='test',reference='cs_test_first',expires=expiration)=>rpc('select public.bind_unipathway_invoice_checkout($1,$2,$3,$4,$5) value',[a,provider,mode,reference,expires]);
 const release=(a,provider='stripe',mode='test',reference='cs_test_first',evidence='Provider confirmed expired and unpaid')=>rpc('select public.close_unipathway_unpaid_checkout($1,$2,$3,$4,$5) value',[a,provider,mode,reference,evidence]);
 const reconcile=(a,evt='evt_reserved',pi='pi_reserved',inv=invoice,t=tenant,s=student,amount=10000,currency='pkr',live=false)=>rpc('select public.reconcile_unipathway_reserved_stripe_payment($1,$2,$3,$4,$5,$6,$7,$8,$9) value',[a,evt,pi,inv,t,s,amount,currency,live]);
 await db.exec('BEGIN');
 try{
  await db.query("insert into public.tenants(id,name,slug) values($1,'Attempt QA','unipathway'),($2,'Other QA','attempt-qa-other')",[tenant,other]);
  for(const actor of [student,peer,finance]){
   await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[actor,actor+'@example.invalid']);
   await db.query('update public.profiles set tenant_id=$1 where user_id=$2',[tenant,actor]);
   await db.query('delete from public.user_roles where user_id=$1',[actor]);
   await db.query('insert into public.user_roles(user_id,tenant_id,role) values($1,$2,$3)',[actor,tenant,actor===finance?'finance_officer':'student']);
  }
  for(const inv of [invoice,drift,funded,pending,expiry,close])await db.query("insert into public.invoices(id,tenant_id,student_id,student_name,amount,paid,status) values($1,$2,$3,'Fictional learner',100,0,'pending')",[inv,tenant,student]);
  await db.query('update public.invoices set paid=10,status=\'partial\' where id=$1',[drift]);
  // Preserve the real funding trigger: the fictional finance actor must be
  // approved and record evidence instead of bypassing the funding guard.
  await db.query("select set_config('request.jwt.claim.sub',$1,true)",[finance]);
  await db.query("update public.invoices set sponsor_amount=25,sponsor_name='Fictional sponsor',sponsor_reference='DEMO-FUND-01',funding_note='Offline reviewed fictional funding evidence' where id=$1",[funded]);
  await db.query("select set_config('request.jwt.claim.sub','',true)");
  await db.query("insert into public.payments(invoice_id,tenant_id,amount,method,reference_number,status) values($1,$2,10,'raast','SYNTHETIC-PENDING','pending')",[pending,tenant]);
  phase='permissions';
  for(const role of ['anon','authenticated']){
   await db.exec('RESET ROLE; SET LOCAL ROLE '+role);
   await denied(()=>reserve());await denied(()=>bind(id(99)));await denied(()=>release(id(99)));await denied(()=>reconcile(id(99)));
   await denied(()=>db.query('select * from public.unipathway_payment_attempts'));
  }
  await db.exec('RESET ROLE; SET LOCAL ROLE service_role');
  phase='reservations';
  for(const r of [()=>reserve(invoice,'other'),()=>reserve(invoice,'stripe','wrong'),()=>reserve(invoice,'stripe','test',9999),()=>reserve(invoice,'stripe','test',10000,other),()=>reserve(invoice,'stripe','test',10000,tenant,peer),()=>reserve(drift,'stripe','test',9000),()=>reserve(funded),()=>reserve(pending)])await denied(r);
  const a=await reserve();ok(a.status==='reserved'&&a.amount_minor===10000,'Reserve exact current balance');
  ok((await reserve()).id===a.id,'Retry reuses one durable attempt');
  await denied(()=>reserve(invoice,'adyen'));await denied(()=>reserve(invoice,'stripe','live'));
  await denied(()=>release(a.id));await denied(()=>reconcile(a.id));
  await denied(()=>bind(a.id,'stripe','test','cs_live_wrong'));
  await denied(()=>bind(a.id,'stripe','test','cs_test_first',new Date(Date.now()-60000).toISOString()));
  const b=await bind(a.id);ok(b.status==='checkout_created','Bind checked provider reference');
  ok((await bind(a.id)).id===a.id,'Binding retries idempotent');
  await denied(()=>bind(a.id,'stripe','test','cs_test_other'));
  phase='settlement';
  await denied(()=>reconcile(a.id,'evt_bad','pi_bad',invoice,tenant,student,9999));
  await denied(()=>reconcile(a.id,'evt_bad','pi_bad',invoice,tenant,student,10000,'pkr',true));
  await denied(()=>reconcile(a.id,'evt_bad','pi_bad',invoice,other));
  await denied(()=>reconcile(a.id,'evt_bad','pi_bad',invoice,tenant,peer));
  await db.exec('RESET ROLE');
  await db.exec("CREATE FUNCTION public.qa_fail_attempt_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'synthetic audit failure'; END; $$; CREATE TRIGGER qa_fail_attempt_audit BEFORE INSERT ON public.audit_logs FOR EACH ROW EXECUTE FUNCTION public.qa_fail_attempt_audit();");
  await db.exec('SET LOCAL ROLE service_role');await denied(()=>reconcile(a.id));
  ok(await rpc('select status value from public.unipathway_payment_attempts where id=$1',[a.id])==='checkout_created','Failed settlement retains reservation');
  ok((await db.query('select paid from public.invoices where id=$1',[invoice])).rows[0].paid==='0.00','Failed settlement preserves balance');
  await db.exec('RESET ROLE; DROP TRIGGER qa_fail_attempt_audit ON public.audit_logs; SET LOCAL ROLE service_role');
  const receipt=await reconcile(a.id);ok(receipt.status==='recorded'&&!!receipt.payment_id,'Existing verified ledger records reserved payment');
  ok((await reconcile(a.id,'evt_redelivered')).status==='duplicate','Duplicate provider intent uses original receipt');
  await denied(()=>reconcile(a.id,'evt_wrong','pi_wrong'));await denied(()=>release(a.id));
  ok(await rpc('select status value from public.unipathway_payment_attempts where id=$1',[a.id])==='settled','Receipt closes attempt atomically');
  ok((await db.query('select paid,status from public.invoices where id=$1',[invoice])).rows[0].status==='paid','Invoice paid only through confirmed ledger');
  await denied(()=>reserve(invoice,'adyen'));
  phase='expiry and provider closure';
  const expired=await reserve(expiry);
  await db.query("update public.unipathway_payment_attempts set created_at=now()-interval '11 minutes' where id=$1",[expired.id]);
  await denied(()=>reserve(expiry));await denied(()=>reserve(expiry,'adyen'));await denied(()=>bind(expired.id,'stripe','test','cs_test_expired'));
  ok(await rpc('select status value from public.unipathway_payment_attempts where id=$1',[expired.id])==='reserved','Unknown timed-out creation is not released');
  const closed=await reserve(close);
  await bind(closed.id,'stripe','test','cs_test_close');
  await denied(()=>release(closed.id,'stripe','test','cs_test_other'));
  await denied(()=>release(closed.id,'stripe','test','cs_test_close','cancel'));
  ok((await release(closed.id,'stripe','test','cs_test_close')).status==='closed_unpaid','Trusted worker records explicit terminal unpaid evidence');
  ok((await release(closed.id,'stripe','test','cs_test_close')).id===closed.id,'Closure retry is stable');
  const replacement=await reserve(close,'adyen');
  ok(replacement.id!==closed.id&&replacement.provider==='adyen','New provider only after verified unpaid closure');
  await bind(replacement.id,'adyen','test','PLDEMO123');
  await denied(()=>reconcile(replacement.id,'evt_wrong','pi_wrong',close));
  ok(await rpc('select status value from public.unipathway_payment_attempts where id=$1',[replacement.id])==='checkout_created','Adyen link is not settled by Stripe');
  console.log(JSON.stringify({paymentReservationChecks:checks,status:'passed',scope:'offline schema only; no real provider calls'}));
 }catch(error){console.error(JSON.stringify({paymentReservationPhase:phase,code:error.code,message:error.message}));throw error;}
 finally{await db.exec('ROLLBACK');await db.exec('RESET ROLE');}
}
