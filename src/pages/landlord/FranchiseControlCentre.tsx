import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Calculator, ClipboardCheck, ShieldCheck } from 'lucide-react';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {WorkspaceSectionSwitcher,WorkspaceSectionPanel,type WorkspaceSectionOption} from '@/components/layout/WorkspaceSectionSwitcher';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/contexts/AuthContext';
import { franchiseClient, type FranchisePlan, type FranchisePlanInput } from '@/integrations/supabase/franchise-types';
import { pagedRows } from '@/lib/pagedRows';
import { franchiseForecast, formatPkr, minor, allocateLecturerCost } from '@/lib/franchisePlanning';
import { FranchiseOperatingReview, FranchiseSettlementPreview } from './FranchiseOperatingReview';
import { FranchiseCommercialDesk } from './FranchiseCommercialDesk';
import FranchiseReceiptReview from './FranchiseReceiptReview';
import FranchiseServiceDesk from './FranchiseServiceDesk';
import FranchiseDeliveryDesk from './FranchiseDeliveryDesk';
import { franchiseManagementEnabled } from '@/lib/franchiseRelease';
import { franchisePortfolio } from '@/lib/franchisePortfolio';

type Centre = { id: string; name: string; status: string };
const moneyFields = [
  ['rent_minor','Monthly rent'], ['deposit_minor','Property deposit'], ['setup_minor','Setup investment'],
  ['centre_gross_minor','Classroom / hybrid gross revenue'], ['consultancy_minor','Eligible consultancy gross income'],
  ['refunds_minor','Refunds'], ['taxes_minor','Indirect taxes'], ['pass_through_minor','Agreed pass-through costs'],
  ['online_referrals_minor','Paid online referrals (HQ revenue)'], ['staff_minor','Local staff costs'],
  ['lecturer_minor','Central lecturer charge'], ['hr_minor','Additional HQ HR charge'], ['other_minor','Other monthly costs'],
] as const;
type MoneyKey = typeof moneyFields[number][0];
const emptyAmounts = () => Object.fromEntries(moneyFields.map(([key])=>[key,'0'])) as Record<MoneyKey,string>;
const initialDetails = { city:'', jurisdiction:'Pakistan' as FranchisePlanInput['jurisdiction'], package:'standard' as FranchisePlanInput['package'],
  operator_name:'', property_model:'hq_head_lease' as FranchisePlanInput['property_model'], head_start:'', head_end:'', sub_start:'', sub_end:'',
  legal_ref:'', landlord_ref:'', compliance_ref:'', review_status:'draft' as FranchisePlanInput['review_status'] };
const control = 'mt-1 block min-h-11 w-full rounded-md border bg-background px-3 py-2';
const section = 'rounded-xl border bg-card p-4 sm:p-6 space-y-4';
const titles = {draft:'Draft',needs_legal_review:'Legal review needed',ready_for_review:'Ready for review (not approved)'};
function economics(a: Record<MoneyKey,number>) {
  return franchiseForecast({ centreGross:a.centre_gross_minor, consultancyGross:a.consultancy_minor, refunds:a.refunds_minor, taxes:a.taxes_minor,
    passThrough:a.pass_through_minor, onlineReferralRevenue:a.online_referrals_minor, rent:a.rent_minor, localStaff:a.staff_minor,
    lecturerCharge:a.lecturer_minor, hrCharge:a.hr_minor, otherCosts:a.other_minor });
}
function Forecast({amounts}:{amounts:Record<MoneyKey,number>}) {
  const f=economics(amounts);
  return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
    {([['Eligible centre and consultancy revenue',f.eligible],['HQ 20% fee',f.royalty],['Branch online referral commission (5%)',f.agentCommission],
      ['HQ online revenue after commission',f.onlineHq],['Separate HQ lecturer and HR charges',f.separateHqCharges],
      ['Branch operating result before tax',f.branchOperatingResult],['Monthly rent exposure',amounts.rent_minor],['Franchisee setup and deposit',amounts.setup_minor+amounts.deposit_minor]] as [string,number][]).map(([label,value])=>
      <div key={label} className="min-w-0 rounded-xl border bg-background p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-xl font-semibold tabular-nums break-words">{formatPkr(value)}</p></div>)}
  </div>;
}
function NetworkPortfolio({plans,choose}:{plans:FranchisePlan[];choose:(id:string)=>void}){
  const [filter,setFilter]=useState('all');
  const portfolio=franchisePortfolio(plans,new Date().toISOString().slice(0,10));
  const rows=portfolio.rows.filter(r=>filter==='all'||r.leaseReview!=='later');
  return <div className="space-y-4">
   <p className="text-sm text-muted-foreground">Latest saved proposals only. These are forecasts and possible contractual exposure, not realised revenue or effective leases.</p>
   <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{([['Monthly HQ franchise fees',formatPkr(portfolio.monthlyHqRoyalty)],['Recorded centre rent',formatPkr(portfolio.recordedRent)],['Potential HQ head-lease rent exposure',formatPkr(portfolio.potentialHqRentExposure)],['Lease renewal / missing date checks',String(portfolio.renewalReview)]] as [string,string][]).map(([l,v])=><div key={l} className="rounded-lg border bg-background p-3"><p className="text-sm text-muted-foreground">{l}</p><p className="text-xl font-semibold tabular-nums break-words">{v}</p></div>)}</div>
   <label className="block text-sm font-medium">Lease review filter<select className={control} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All latest proposals</option><option value="attention">Missing dates, expired or due within 90 days</option></select></label>
   <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{rows.map(({plan,forecast,days,leaseReview})=><div key={plan.id} className="rounded-lg border p-3 space-y-2"><h3 className="font-semibold break-words">{plan.city} · {plan.jurisdiction}</h3><p className="text-sm">Revision {plan.revision} · {titles[plan.review_status]}</p><p className="text-sm">Projected HQ fee: {formatPkr(forecast.royalty)}</p><p className="text-sm">{leaseReview==='unrecorded'?'Lease dates missing':days!==null&&days<0?'Recorded lease end has passed':days===0?'Recorded lease end today':days+' days to earliest recorded lease end'}</p><Button variant="outline" type="button" onClick={()=>choose(plan.tenant_id)}>Review proposal</Button></div>)}</div>
   {!rows.length&&<p className="text-sm text-muted-foreground">No proposals match this filter.</p>}
  </div>;
}
function LecturerPlanner(){
  const [cost,setCost]=useState('120000'),[first,setFirst]=useState('30'),[second,setSecond]=useState('25'),[others,setOthers]=useState('45');
  let result:ReturnType<typeof allocateLecturerCost>|null=null;
  try { if (![first,second,others].every(x=>/^\d+$/.test(x))) throw Error(); result=allocateLecturerCost(minor(cost),[{centreId:'Centre A',students:Number(first)},{centreId:'Centre B',students:Number(second)},{centreId:'Other centres',students:Number(others)}]); } catch { /* Invalid inputs remain unquoted. */ }
  return <section className={section}><h2 className="flex items-center gap-2 text-lg font-semibold"><Calculator className="size-5"/>Shared lecturer cost planner</h2>
    <p className="text-sm text-muted-foreground">Illustrative allocation only. Enter agreed costs and actual participating student numbers before separately approving an invoice.</p>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {([[ 'Monthly lecturer cost (PKR)',cost,setCost],['Centre A students',first,setFirst],['Centre B students',second,setSecond],['Other centre students',others,setOthers]] as [string,string,(v:string)=>void][]).map(([label,value,set])=>
        <label key={label} className="text-sm font-medium">{label}<Input className="mt-1" inputMode="decimal" value={value} onChange={e=>set(e.target.value)}/></label>)}
    </div>
    {result?<div className="grid gap-2 sm:grid-cols-3">{result.map(r=><p className="rounded-lg border p-3" key={r.centreId}>{r.centreId}: <strong>{formatPkr(r.amount)}</strong></p>)}</div>:<p role="status">Enter valid amounts and positive total enrolment.</p>}
  </section>;
}
export default function FranchiseControlCentre() {
  const {user,loading}=useAuth();
  if(!franchiseManagementEnabled())return <DashboardLayout title="Franchise management"><p role="status" className="rounded-xl border bg-card p-4">Franchise workspace is not released. Database, role isolation and operational acceptance are required before enablement.</p></DashboardLayout>;
  if(loading)return <DashboardLayout title="Franchise management"><p role="status">Verifying workspace membership…</p></DashboardLayout>;
  if(!user?.id||!user.roles?.includes(user.role)||(user.role!=='superadmin'&&(user.role!=='centre_director'||!user.tenantId)))return <DashboardLayout title="Franchise management"><p role="alert">Verified platform owner or centre director access is required.</p></DashboardLayout>;
  return <FranchiseWorkspace key={[user.id,user.tenantId||'global',user.role,user.roles.join(',')].join(':')}/>;
}
function FranchiseWorkspace() {
  const { user } = useAuth();
  const hq = user?.role === 'superadmin' && user.roles.includes('superadmin');
  const branch = user?.role === 'centre_director' && user.roles.includes('centre_director') && !!user.tenantId;
  const [centres,setCentres]=useState<Centre[]>([]),[plans,setPlans]=useState<FranchisePlan[]>([]);
  const [selected,setSelected]=useState(''),[revision,setRevision]=useState(0),[loading,setLoading]=useState(true),[error,setError]=useState('');
  const [feedback,setFeedback]=useState(''),[busy,setBusy]=useState(false),[details,setDetails]=useState(initialDetails),[amounts,setAmounts]=useState(emptyAmounts);
  const lock=useRef(false);
  const [activeSection,setActiveSection]=useState('overview');
  const [baseRevision,setBaseRevision]=useState(0);
  const tenantId = hq ? selected : user?.tenantId || '';
  useEffect(()=>{
    let current=true; setLoading(true);setError('');setPlans([]);setCentres([]);
    if (!hq && !branch) {setLoading(false);return;}
    void (async()=>{
      try{
        const rows=await pagedRows<FranchisePlan>(()=>hq ? franchiseClient.from('uni_franchise_plans').select('*') : franchiseClient.from('uni_franchise_plans').select('*').eq('tenant_id',user!.tenantId!),()=>current);
        const records=hq?await pagedRows<Centre>(()=>franchiseClient.from('tenants').select('id,name,status'),()=>current):[];
        if (!current) return;
        if (new Set(rows.map(r=>r.id)).size!==rows.length || new Set(records.map(c=>c.id)).size!==records.length || (!hq&&rows.some(r=>r.tenant_id!==user?.tenantId)) || (hq&&rows.some(r=>!records.some(c=>c.id===r.tenant_id)))) throw Error('Unverified centre or duplicate records');
        setPlans(rows);setCentres(records.sort((a,b)=>a.name.localeCompare(b.name)));
      } catch { if(current){setPlans([]);setCentres([]);setError('Franchise planning records could not be verified. The database foundation may not have been installed yet. No draft can be saved or reported as live.');} }
      finally { if(current)setLoading(false); }
    })();
    return()=>{current=false;};
  },[hq,branch,user?.id,user?.tenantId,revision]);
  const latest = plans.filter(p=>p.tenant_id===tenantId).sort((a,b)=>b.revision-a.revision)[0];
  const availableSections:WorkspaceSectionOption[]=[{id:'overview',label:'Overview',description:'Network and centre portfolio, commercial terms and the latest recorded plan.'},...(hq?[{id:'proposal',label:'Proposal',description:'Prepare a new commercial proposal revision.'}]:[]),...(!loading&&!error&&latest?[{id:'readiness',label:'Readiness',description:'Review legal, academic and operational evidence.'},{id:'commercial',label:'Commercial',description:'Versioned commercial records and monthly declarations.'},{id:'receipts',label:'Receipts',description:'Matched payment evidence and draft revenue reconciliation.'},{id:'services',label:'Services',description:'Central lecturer and HR service requests.'},{id:'delivery',label:'Delivery',description:'Acceptance, completed service and independent billing review.'}]:[]),{id:'calculator',label:'Cost planner',description:'Illustrative allocation; not a booking, invoice or payable.'}];
  const visibleSection=availableSections.some(item=>item.id===activeSection)?activeSection:'overview';
  const panel=(id:string,children:React.ReactNode)=><WorkspaceSectionPanel key={id==='overview'||id==='proposal'||id==='calculator'?id:[id,tenantId,latest?.id||'none'].join(':')} id={'franchise-'+id} active={visibleSection===id}>{children}</WorkspaceSectionPanel>;
  function choose(id:string) {
    if(lock.current)return;
    setSelected(id);setDetails(initialDetails);setAmounts(emptyAmounts());setFeedback('');
    const record=plans.filter(p=>p.tenant_id===id).sort((a,b)=>b.revision-a.revision)[0];
    setBaseRevision(record?.revision||0);
    if(record){
      setDetails({city:record.city,jurisdiction:record.jurisdiction,package:record.package,operator_name:record.operator_name,property_model:record.property_model,
        head_start:record.head_start||'',head_end:record.head_end||'',sub_start:record.sub_start||'',sub_end:record.sub_end||'',legal_ref:record.legal_ref,
        landlord_ref:record.landlord_ref,compliance_ref:record.compliance_ref,review_status:record.review_status});
      setAmounts(Object.fromEntries(moneyFields.map(([key])=>[key,(record[key]/100).toFixed(2)])) as Record<MoneyKey,string>);
    }
  }
  let parsed:Record<MoneyKey,number>|null=null;
  try { const a=Object.fromEntries(moneyFields.map(([key])=>[key,minor(amounts[key])])) as Record<MoneyKey,number>; economics(a); parsed=a; } catch { /* Invalid forecast is not displayed or saved. */ }
  async function save(e:React.FormEvent){
    e.preventDefault();if(!hq||!tenantId||!parsed||loading||error||lock.current)return;
    if((latest?.revision||0)!==baseRevision){setFeedback('The saved proposal revision changed. Reload the latest proposal before saving. Your current edits have not been submitted.');return;}
    const d=details;
    if(!d.city.trim()||!d.operator_name.trim()){setFeedback('Enter city and operator name.');return;}
    const datePair=(start:string,end:string)=>!start&&!end||!!start&&!!end&&end>start;
    if(!datePair(d.head_start,d.head_end)||!datePair(d.sub_start,d.sub_end)||(d.sub_start&&(!d.head_start||d.sub_start<d.head_start||d.sub_end>d.head_end))){setFeedback('Enter complete, ordered lease dates. Sublease must be within head lease.');return;}
    if(d.review_status==='ready_for_review'&&(!d.legal_ref.trim()||!d.landlord_ref.trim()||!d.compliance_ref.trim()||!d.head_start||(d.property_model!=='tripartite'&&!d.sub_start))){setFeedback('Add legal, landlord and compliance evidence references and applicable lease dates.');return;}
    const input:FranchisePlanInput={...d,...parsed,tenant_id:tenantId,revision:(latest?.revision||0)+1,head_start:d.head_start||null,head_end:d.head_end||null,sub_start:d.sub_start||null,sub_end:d.sub_end||null};
    lock.current=true;setBusy(true);setFeedback('');
    try{
      const {data,error:e}=await franchiseClient.from('uni_franchise_plans').insert(input).select('id,tenant_id,revision').single();
      if(e||!data||data.tenant_id!==tenantId||data.revision!==input.revision)throw Error();
      setBaseRevision(input.revision);setFeedback('Draft revision saved. No lease, franchise, payment or enrolment has been activated.');setRevision(v=>v+1);
    }catch{setFeedback('Save was not confirmed. Refresh records before retrying; an existing revision may already have been saved.');setRevision(v=>v+1);}
    finally{lock.current=false;setBusy(false);}
  }
  if(!hq&&!branch)return <DashboardLayout title="Franchise management"><p role="alert">Verified platform owner or centre director access is required.</p></DashboardLayout>;
  return <DashboardLayout title={hq?'Franchise control centre':'My franchise centre'} subtitle="Property, commercial terms and academic delivery planning — draft only" actions={<Button variant="outline" disabled={loading||busy} onClick={()=>setRevision(v=>v+1)}>Refresh records</Button>}>
    <div className="space-y-5">
      {loading&&<p role="status">Verifying centre and planning records…</p>}
      {error&&<p role="alert" className="rounded-lg border p-4">{error}</p>}
      {feedback&&<p role="status" className="rounded-lg border p-4">{feedback}</p>}
      {tenantId&&<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4"><div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Current centre</p><p className="font-semibold break-words">{hq?(centres.find(c=>c.id===tenantId)?.name||'Selected centre'):(latest?.city||'Your centre')}</p><p className="text-sm text-muted-foreground">{latest?'Plan revision '+latest.revision:'No saved plan'}</p></div>{hq&&<Button type="button" variant="outline" disabled={busy} onClick={()=>setActiveSection('overview')}>Choose centre</Button>}</div>}
      <WorkspaceSectionSwitcher id="franchise" label="Franchise workflow" items={availableSections} active={visibleSection} onChange={setActiveSection}/>
      {panel('overview',<>
      <section className={section}><h2 className="flex items-center gap-2 text-lg font-semibold"><ShieldCheck className="size-5"/>Commercial boundaries</h2>
        <p className="text-sm">UniPathway retains brand, technology, LMS, marketing and academic standards. Franchisee funds setup, rent, local staff and utilities. Core fee is 20% of eligible centre and consultancy gross income; online referrals use the separate proposed 5% agent commission. Central lecturer and additional HR charges are separate.</p>
        <p className="rounded-lg border p-3 text-sm">Planning only: no payments, automatic deductions, legal approval, tenancy creation, activation or access changes. For Mirpur and other AJK locations, record local legal and landlord evidence before review.</p>
        <div className="flex flex-wrap gap-2">{hq?<><Button asChild variant="outline"><Link to="/landlord/centres">Existing centres</Link></Button><Button asChild variant="outline"><Link to="/landlord/finance">Existing finance</Link></Button><Button asChild variant="outline"><Link to="/landlord/compliance">Compliance</Link></Button></>:<><Button asChild variant="outline"><Link to="/director/finance">Centre finance</Link></Button><Button asChild variant="outline"><Link to="/director/agents">Agent workspace</Link></Button></>}</div>
      </section>
      {hq&&!loading&&!error&&<section className={section}><h2 className="flex items-center gap-2 text-lg font-semibold"><Building2 className="size-5"/>Centre portfolio</h2>
        <p className="text-sm text-muted-foreground">{new Set(plans.map(p=>p.tenant_id)).size} centre(s) with saved draft plans. Existing tenants are reused; no new centre is created here.</p>
        <label className="block text-sm font-medium">Existing centre<select className={control} value={selected} disabled={busy} onChange={e=>choose(e.target.value)}><option value="">Select centre</option>{centres.map(c=><option key={c.id} value={c.id}>{c.name} ({c.status})</option>)}</select></label>
        {!centres.length&&<p>Create an onboarding centre through existing centre management first.</p>}
        {plans.length>0&&<NetworkPortfolio plans={plans} choose={choose}/>}
      </section>}
      {!loading&&!error&&tenantId&&<section className={section}><h2 className="flex items-center gap-2 text-lg font-semibold"><ClipboardCheck className="size-5"/>Latest saved plan</h2>
        {latest?<><p className="text-sm">{latest.city} · {latest.jurisdiction} · {latest.package.replaceAll('_',' ')} · Revision {latest.revision} · {titles[latest.review_status]}</p>
          <p className="text-sm">Operator: {latest.operator_name} · Property model: {latest.property_model.replaceAll('_',' ')} · Lease end: {latest.head_end||'Not recorded'} · Sublease end: {latest.sub_end||'Not recorded'}</p>
          <p className="text-sm">Evidence recorded: legal {latest.legal_ref?'yes':'no'}, landlord {latest.landlord_ref?'yes':'no'}, compliance {latest.compliance_ref?'yes':'no'}. References are not an approval.</p>
          <Forecast amounts={latest}/>
          <details><summary className="cursor-pointer text-sm font-medium">Draft revision history</summary><ul className="mt-2 space-y-1 text-sm">{plans.filter(p=>p.tenant_id===tenantId).sort((a,b)=>b.revision-a.revision).map(p=><li key={p.id}>Revision {p.revision} · {titles[p.review_status]} · {new Date(p.created_at).toLocaleDateString('en-GB')}</li>)}</ul></details>
        </>:<p>No franchise plan has been recorded for this centre.</p>}
      </section>}
      </>)}
      {hq&&panel('proposal',<section className={section}><h2 className="text-lg font-semibold">Prepare franchise proposal</h2><p className="text-sm text-muted-foreground">Amounts are monthly PKR forecasts except setup investment and deposit. Do not enter identity documents, account details or confidential legal material into evidence references.</p>
        {!tenantId&&<p className="rounded-lg border p-3 text-sm">Choose an existing centre in Overview before preparing a proposal.</p>}
        {tenantId&&!loading&&!error&&(latest?.revision||0)!==baseRevision&&<div role="alert" className="space-y-2 rounded-lg border p-3 text-sm"><p>The saved revision changed. Saving is blocked until you reload the latest proposal. Reloading discards the current unsaved edits.</p><Button type="button" variant="outline" disabled={busy} onClick={()=>choose(tenantId)}>Reload saved proposal</Button></div>}
        <form className="space-y-5" onSubmit={save}>
          <fieldset className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" disabled={busy}>
            <label className="text-sm font-medium">City<Input className="mt-1" required maxLength={120} value={details.city} onChange={e=>setDetails(d=>({...d,city:e.target.value}))}/></label>
            <label className="text-sm font-medium">Operator company<Input className="mt-1" required maxLength={160} value={details.operator_name} onChange={e=>setDetails(d=>({...d,operator_name:e.target.value}))}/></label>
            <label className="text-sm font-medium">Jurisdiction<select className={control} value={details.jurisdiction} onChange={e=>setDetails(d=>({...d,jurisdiction:e.target.value as typeof d.jurisdiction}))}><option>Pakistan</option><option>AJK</option></select></label>
            <label className="text-sm font-medium">Centre format<select className={control} value={details.package} onChange={e=>setDetails(d=>({...d,package:e.target.value as typeof d.package}))}><option value="express">Express</option><option value="standard">Standard</option><option value="regional_academy">Regional academy</option></select></label>
            <label className="text-sm font-medium">Property control<select className={control} value={details.property_model} onChange={e=>setDetails(d=>({...d,property_model:e.target.value as typeof d.property_model}))}><option value="hq_head_lease">HQ head lease</option><option value="authorised_local_entity">Authorised local entity</option><option value="tripartite">Tripartite landlord agreement</option></select></label>
            <label className="text-sm font-medium">Review stage<select className={control} value={details.review_status} onChange={e=>setDetails(d=>({...d,review_status:e.target.value as typeof d.review_status}))}><option value="draft">Draft</option><option value="needs_legal_review">Needs legal review</option><option value="ready_for_review">Ready for review (not approved)</option></select></label>
            {([['head_start','Head lease start'],['head_end','Head lease end'],['sub_start','Sublease start'],['sub_end','Sublease end']] as const).map(([key,label])=><label key={key} className="text-sm font-medium">{label}<Input className="mt-1" type="date" value={details[key]} onChange={e=>setDetails(d=>({...d,[key]:e.target.value}))}/></label>)}
            {([['legal_ref','Legal review reference'],['landlord_ref','Landlord consent reference'],['compliance_ref','Academic compliance reference']] as const).map(([key,label])=><label key={key} className="text-sm font-medium">{label}<Input className="mt-1" maxLength={160} value={details[key]} onChange={e=>setDetails(d=>({...d,[key]:e.target.value}))}/></label>)}
          </fieldset>
          <fieldset className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" disabled={busy}><legend className="mb-3 font-semibold">Monthly economics and setup</legend>
            {moneyFields.map(([key,label])=><label key={key} className="text-sm font-medium">{label} (PKR)<Input className="mt-1" inputMode="decimal" value={amounts[key]} onChange={e=>setAmounts(a=>({...a,[key]:e.target.value}))}/></label>)}
          </fieldset>
          {parsed?<Forecast amounts={parsed}/>:<p role="alert">Check non-negative amounts and ensure adjustments do not exceed eligible revenue.</p>}
          <Button type="submit" disabled={!tenantId||!parsed||loading||!!error||busy||(latest?.revision||0)!==baseRevision}>{busy?'Saving…':'Save new draft revision'}</Button>
          <p className="text-sm text-muted-foreground">A saved proposal is not a signed franchise agreement or a settlement statement.</p>
        </form>
      </section>)}
      {!loading&&!error&&latest&&<>
        {panel('readiness',<FranchiseOperatingReview key={latest.id} plan={latest} hq={hq}/>)}
        {panel('commercial',<FranchiseCommercialDesk key={latest.id} plan={latest} hq={hq}/>)}
        {panel('receipts',<><FranchiseReceiptReview key={latest.id} plan={latest} hq={hq}/><FranchiseSettlementPreview key={tenantId||'draft'}/></>)}
        {panel('services',<FranchiseServiceDesk key={latest.id} plan={latest} hq={hq}/>)}
        {panel('delivery',<FranchiseDeliveryDesk key={latest.id} plan={latest} hq={hq}/>)}
      </>}
      {panel('calculator',<><LecturerPlanner/>{(!latest||loading||!!error)&&<FranchiseSettlementPreview key={tenantId||'draft'}/>}</>)}
    </div>
  </DashboardLayout>;
}
