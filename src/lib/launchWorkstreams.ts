import {integrationCurrent,readinessCheckCurrent,type ReadinessCheck,type ReadinessIntegration} from '@/lib/readiness';

export type Priority='P0'|'P1'|'P2';
export type Workstream={id:string;priority:Priority;title:string;owner:string;checks:readonly string[];providers:readonly string[];next:string;separate:string};
export const launchWorkstreams:readonly Workstream[]=[
 {id:'privacy',priority:'P0',title:'Security, privacy and agent finance',owner:'Platform owner · centre finance',checks:['full_migration_replay','tenant_role_isolation','backup_restore_drill','sponsor_liability_reconciliation'],providers:[],next:'Review managed employer privacy and agent ledger patches in dependency order; verify RLS, withdrawal, reconciliation and rollback with authorised test accounts.',separate:'Schema presence, independent finance reconciliation, and signed-in negative tests require separate receipts. Never replay historical migrations or enable payout gates from this screen.'},
 {id:'payments',priority:'P0',title:'Pakistan payment acceptance',owner:'Centre finance · provider administrator',checks:['live_payment_reconciliation'],providers:['institutional_payments','payment_gateway'],next:'Confirm the contracted PKR gateway, server credentials and webhook verification; reconcile a permitted test receipt, refund and duplicate event. Verify franchise revenue streams, central service quotes and agent attribution separately.',separate:'No charge or refund is initiated here.'},
 {id:'education',priority:'P0',title:'Institutional identity, email and teaching',owner:'Microsoft tenant and mail administrator',checks:['institutional_email_e2e','teams_classroom_smoke_test'],providers:['institutional_email','microsoft_education','microsoft_entra_graph'],next:'Confirm domain ownership, mail delivery, institutional MFA, delegated Graph permissions and licences; test invitations, cancellation and a private recording.',separate:'Actual account provisioning and provider health must be independently verified.'},
 {id:'stemcoach',priority:'P0',title:'STEMCoach learning connection',owner:'Academic operations · integration owner',checks:['student_lifecycle_e2e'],providers:['stemcoach_sso','stemcoach_progress_sync'],next:'Verify the Pakistan centre mapping, consent, account linkage, identity exchange and deduplicated progress receipts with a permitted test learner.',separate:'Neither an existing integration key nor a catalogue link establishes live SSO.'},
 {id:'careers',priority:'P1',title:'Careers and university progression',owner:'Admissions · employer partnerships',checks:['partner_agreement_verification','centre_and_qualification_approvals'],providers:['partner_admissions'],next:'Verify employer membership, withdrawal privacy, approved public posting projection and university agreements before real candidate or partner access.',separate:'Independent job-seeker onboarding, public vacancies and institutional data sharing require their own access and consent design.'},
 {id:'labs',priority:'P1',title:'Technology, audio and media labs',owner:'Academic delivery · classroom administrator',checks:['language_room_audio_e2e','cloud_lab_lifecycle_e2e','scorm_lti_content_e2e','course_materials_approved'],providers:['virtual_lab_provider','virtual_labs'],next:'Run browser and headset trials, verify managed lab provision/expiry/cleanup, check Teams or OBS recording intake and controlled private publication.',separate:'Device checks are local; they do not prove cloud capacity, transcription or media retention.'},
 {id:'academy',priority:'P1',title:'Trading Academy, AI and WhatsApp services',owner:'Academic lead · integration and communications owners',checks:['omniqora_ai_e2e'],providers:['omniqora_central_factory','omniqora_factory','sms_whatsapp'],next:'Verify the versioned Pakistan academic catalogue and scoped AI purposes; rehearse signed message ingress, human escalation and opt-out before automation.',separate:'Trading Academy scheme approval, budget limits, provider credentials and staffed inbox require separate evidence. No learner export or real trading.'},
 {id:'acceptance',priority:'P2',title:'Responsive release and real-role acceptance',owner:'QA · centre leadership',checks:['publication_release_verified','desktop_mobile_task_flows','offline_restart_and_sync','public_contact_and_course_information','guardian_child_isolation','assessment_annotation_and_history'],providers:['apple_app_store','google_play'],next:'Verify the published main build, native signing and distribution, every role on supported devices, accessibility, offline reconnect and actual restricted-data paths.',separate:'Synthetic CI does not replace signed-in or physical-device acceptance.'}
];

export function launchWorkstreamEvidence(checks:readonly ReadinessCheck[],integrations:readonly ReadinessIntegration[],now:number){
 const checkMap=new Map(checks.map(c=>[c.check_key,c]));
 const providerMap=new Map(integrations.map(i=>[i.integration_key,i]));
 return launchWorkstreams.map(stream=>{
  const gates=[...stream.checks.map(key=>{
   const record=checkMap.get(key);
   return {key,kind:'check' as const,recordId:record?.id,state:record?(readinessCheckCurrent(record,now)?'current' as const:'outstanding' as const):'missing' as const,required:false};
  }),...stream.providers.map(key=>{
   const record=providerMap.get(key);
   return {key,kind:'provider' as const,recordId:record?.id,state:record?(integrationCurrent(record,now)?'current' as const:'outstanding' as const):'missing' as const,required:record?.required_for_launch===true};
  })];
  return {...stream,gates,current:gates.filter(g=>g.state==='current').length,outstanding:gates.filter(g=>g.state!=='current').length};
 });
}

/** Export an action plan without evidence notes, account/tenant IDs, raw provider metadata or credentials. */
export function launchActionPlan(checks:readonly ReadinessCheck[],integrations:readonly ReadinessIntegration[],now:number){
 return {format:'unipathway-launch-plan-v1',generatedAt:new Date(now).toISOString(),disclaimer:'Recorded evidence only; independent live approval remains required.',workstreams:launchWorkstreamEvidence(checks,integrations,now).map(({id,priority,title,owner,next,separate,gates})=>({id,priority,title,owner,next,separate,gates:gates.map(({key,kind,state,required})=>({key,kind,state,required}))}))};
}
