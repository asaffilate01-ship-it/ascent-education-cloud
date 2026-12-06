import {DEMO_ROLES} from './unipathway-demo-guard.mjs';

export const DEMO_FOUNDATION_TAG='unipathway-demo-foundation-v2';
const fixtureId=n=>'d3100000-0000-4000-8000-'+String(n).padStart(12,'0');

/** Reproducible fictional dataset. No passwords, external identifiers, network
 * destinations or real accounts. Use only in the disposable offline rehearsal.
 * A hosted operator must map these actors to independently provisioned identities.
 */
export function demoFoundation(){
 const centreA={id:fixtureId(1),name:'Demo Jhelum Learning Centre',slug:'unipathway-demo'};
 const centreB={id:fixtureId(2),name:'Demo Independent Centre',slug:'unipathway-demo-other'};
 const actor=(key,role,centre,n)=>({key,role,tenantId:centre.id,roleTenantId:role==='superadmin'?null:centre.id,id:fixtureId(n),email:'fixture.'+key.replaceAll('_','-')+'@example.invalid',name:'Demo '+key.replaceAll('_',' ')});
 const actors=DEMO_ROLES.map((role,index)=>actor(role,role,centreA,100+index));
 actors.push(actor('student_second','student',centreA,200),actor('student_third','student',centreA,201),actor('applicant','student',centreA,202),actor('foreign_student','student',centreB,203),actor('foreign_director','centre_director',centreB,204));
 const byKey=Object.fromEntries(actors.map(a=>[a.key,a]));
 const programmes=['Computing practice','Business practice','Accounting practice'].map((name,i)=>({id:fixtureId(300+i),title:'Demo '+name,level:String(3+i),awardingBody:['OTHM','QUALIFI','IAB'][i],tenantId:centreA.id,moduleId:fixtureId(310+i),moduleTitle:'Demo '+name+' module',learnerId:byKey[['student','student_second','student_third'][i]].id,invoiceId:fixtureId(320+i),classId:fixtureId(330+i),applicationId:fixtureId(340+i),amount:[12000,15000,18000][i]}));
 const partners=['North Institute','Global Learning College','Language Learning Provider'].map((name,i)=>({id:fixtureId(400+i),name:'Demo '+name,slug:'demo-partner-'+(i+1),kind:i===2?'language_provider':'university'}));
 const employers=['Software Studio','Business Services','Engineering Group'].map((name,i)=>({id:fixtureId(410+i),name:'Demo '+name,sector:['Technology','Business','Engineering'][i]}));
 return {version:DEMO_FOUNDATION_TAG,centres:[centreA,centreB],actors,byKey,programmes,partners,employers,foreignProgrammeId:fixtureId(500),foreignModuleId:fixtureId(501),foreignEmployerId:fixtureId(502),foreignPartnerId:fixtureId(503),guardianLinkId:fixtureId(504),pendingApplicationId:fixtureId(505),additionalEmployerId:fixtureId(506),additionalPartnerId:fixtureId(507)};
}
export function demoFoundationSummary(plan=demoFoundation()){
 return {version:plan.version,roles:DEMO_ROLES.length,distinctActors:plan.actors.length,centres:plan.centres.length,programmes:plan.programmes.length,modules:plan.programmes.length,classes:plan.programmes.length,invoices:plan.programmes.length,employerExamples:plan.employers.length,educationPartnerExamples:plan.partners.length,scope:'Offline fictional fixture plan; no hosted provisioning or provider activation'};
}
