import ModuleHistory from '@/components/learning/ModuleHistory';
import IntakeReview from '@/components/learning/IntakeReview';
import CatalogueCoverage from '@/components/CatalogueCoverage';
import {planningWorkshop} from '@/lib/learning/planningWorkshop';
import { starterFor } from '@/lib/learning/moduleStarters';

function ProposedLesson({code,title,moduleCode}:{code:string|null; title:string;moduleCode?:string|null}) {
  const plan=moduleCode===undefined?starterFor(code,title):planningWorkshop(code,moduleCode,title);
  if(!plan)return null;
  return <details className="w-full min-w-0 text-sm">
    <summary className="cursor-pointer py-3 font-semibold">Draft lesson · Proposed {plan.slot}</summary>
    <p>Proposed within this programme only. Check evidence, staffing, room capacity and clashes before scheduling. No booking made.</p>
    <h4 className="mt-3 font-bold">{plan.title}</h4>
    <p className="whitespace-pre-line py-2">{plan.body}</p>
  </details>;
}

import SchoolDelivery from '@/components/SchoolDelivery';
import {programmeSchool,privateOutline,teachingSchools} from '@/lib/schoolRoutes';
import AcademySchemeReview from '@/components/finance/AcademySchemeReview';
import JhelumSlotPlanner from '@/components/teaching/JhelumSlotPlanner';
import ModuleLecturerAssignment from '@/components/ModuleLecturerAssignment';
import {useAuth} from '@/contexts/AuthContext';
import {Link,useSearchParams} from 'react-router-dom';
import DashboardLayout from '@/components/layout/DashboardLayout';
import StatusBadge from '@/components/ui/StatusBadge';
import { BookOpen, Users, Award, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { useSupabaseQuery } from '@/hooks/useSupabaseQuery';
import { DashboardSkeleton } from '@/components/ui/Skeletons';
import {Input} from '@/components/ui/input';
import {matchesLocalSearch} from '@/lib/localSearch';
import {programmeEnrolmentCounts} from '@/lib/learning/programmeEnrolmentCounts';
import {awardingBodyLabel,isIndependentPreparation} from '@/lib/ieltsProgrammeSetup';

export default function ProgrammeManagement() {
  const {user,loading}=useAuth();
  return <ProgrammeWorkspace key={JSON.stringify([user?.id,user?.tenantId,user?.role,user?.roles,Boolean(loading)])}/>;
}
function ProgrammeWorkspace(){
  const {user,loading:authLoading}=useAuth();
  const verified=!authLoading&&!!user?.id&&!!user.tenantId&&user.roles?.includes(user.role)&&['centre_director','programme_leader'].includes(user.role);
  const filters=verified?[{column:'tenant_id',operator:'eq' as const,value:user!.tenantId!}]:[];
  const [selectedProgramme, setSelectedProgramme] = useState<string | null>(null);
  const [params,setParams]=useSearchParams();
  const school=teachingSchools.find(s=>s.slug===params.get('school'))?.slug??'';
  const [query,setQuery]=useState(''),[status,setStatus]=useState('all'),[page,setPage]=useState(0);
  const { data: programmes, loading, error: programmeError, refetch: refreshProgrammes } = useSupabaseQuery('programmes', {
    enabled:verified, filters, orderBy: { column: 'title', ascending: true },
  });
  const { data: modules, loading: modulesLoading, error: moduleError, refetch: refreshModules } = useSupabaseQuery('modules', {
    enabled:verified, filters, orderBy: { column: 'title', ascending: true },
  });

  const enrolments=useSupabaseQuery('student_enrolments',{enabled:verified,select:'id,tenant_id,programme_id,status',filters:[...filters,{column:'status',operator:'eq',value:'active'}]});
  if (!verified) return <DashboardLayout title="Programme Management"><p role="alert">An active Programme Leader or Centre Director role and verified centre membership are required.</p></DashboardLayout>;
  if (programmeError || moduleError) return <DashboardLayout title="Programme Management"><p role="alert">Courses or modules could not be loaded.</p><Button onClick={()=>{void refreshProgrammes();void refreshModules();}}>Retry</Button></DashboardLayout>;
  if (loading || modulesLoading) return <DashboardLayout title="Programme Management"><DashboardSkeleton /></DashboardLayout>;

  const programmeIds=new Set(programmes.map(p=>p.id));
  if(programmeIds.size!==programmes.length||programmes.some(p=>p.tenant_id!==user.tenantId)||new Set(modules.map(m=>m.id)).size!==modules.length||modules.some(m=>m.tenant_id!==user.tenantId||!programmeIds.has(m.programme_id)))return <DashboardLayout title="Programme Management"><p role="alert">Programme and module relationships could not be verified.</p><Button onClick={()=>{void refreshProgrammes();void refreshModules();}}>Retry records</Button></DashboardLayout>;
  const counts=enrolments.loading||enrolments.error?null:programmeEnrolmentCounts(user.tenantId!,programmes,enrolments.data);
  const matches=programmes.filter(p=>(!school||programmeSchool(p.course_number)?.slug===school)&&(status==='all'||p.status===status)&&matchesLocalSearch([p.title,p.level,p.awarding_body,p.course_number].filter(Boolean).join(' '),query));
  const last=Math.max(0,Math.ceil(matches.length/20)-1),currentPage=Math.min(page,last);
  const contentPath=user.role==='programme_leader'?'/programme/course-content':'/director/course-content';
  const selected = programmes.find((p) => p.id === selectedProgramme);
  const chooseSchool=(slug:string)=>{const next=new URLSearchParams(params);if(slug)next.set('school',slug);else next.delete('school');setParams(next,{replace:true,preventScrollReset:true});setSelectedProgramme(null);setPage(0);setQuery('');setStatus('all');};
  const selectedModules = modules.filter((m) => m.programme_id === selectedProgramme);

  return (
    <DashboardLayout
      title="Programme Management"
      subtitle="Manage courses, modules, and curriculum"
      actions={<Button size="sm" asChild><Link to={contentPath}>Open curriculum library</Link></Button>}
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="surface-card p-4 text-center">
          <p className="text-2xl font-bold text-primary">{programmes.filter((p) => p.status === 'active').length}</p>
          <p className="text-xs text-muted-foreground mt-1">Active Programmes</p>
        </div>
        <div className="surface-card p-4 text-center">
          <p className="text-2xl font-bold">{counts?.total ?? '—'}</p>
          <p className="text-xs text-muted-foreground mt-1">Visible active enrolment records</p>
        </div>
        <div className="surface-card p-4 text-center">
          <p className="text-2xl font-bold">{new Set(programmes.filter(p=>!privateOutline(p)&&!isIndependentPreparation(p.awarding_body)).map(p=>p.awarding_body)).size}</p>
          <p className="text-xs text-muted-foreground mt-1">Awarding Bodies</p>
        </div>
        <div className="surface-card p-4 text-center">
          <p className="text-2xl font-bold">{modules.length}</p>
          <p className="text-xs text-muted-foreground mt-1">Total Modules</p>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm"><p className="min-w-0 flex-1 text-muted-foreground" role="status">{enrolments.loading?'Checking active enrolment records…':counts?'Counts reflect RLS-visible active enrolment records, not distinct learners, verified payments or guaranteed seats.':'Active enrolments could not be verified. Counts are unavailable; stored programme counters are not substituted.'}</p><Button variant="outline" disabled={enrolments.loading} onClick={()=>void enrolments.refetch()}>Refresh enrolment counts</Button></div>
      <section className="surface-card mb-4 space-y-3 p-4" aria-label="School delivery">
        {user.role==='centre_director'&&<CatalogueCoverage key={user.tenantId} tenant={user.tenantId!} programmes={programmes} choose={chooseSchool}/>}
        <SchoolDelivery programmes={programmes} modules={modules} tenant={user.tenantId!} director={user.role==='centre_director'} choose={chooseSchool}/>
        <label className="block text-sm font-semibold">School
          <select id="school-filter" className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3" value={school} onChange={e=>{chooseSchool(e.target.value);}}>
            <option value="">All programmes including unclassified courses</option>
            {teachingSchools.map(s=><option key={s.slug} value={s.slug}>{s.title}</option>)}
          </select>
        </label>
        {school && <p className="text-sm" role="status">{matches.length} matching programmes · {matches.filter(privateOutline).length} private outlines. <Link className="underline" to={'/schools/'+school}>View public school information</Link>{user.role==='centre_director'&&<Link className="block py-3 font-semibold text-primary underline" to={'/director/readiness?school='+school}>Open school launch plan</Link>}</p>}
        <p className="text-xs text-muted-foreground">Private outlines are for curriculum planning. They cannot accept enrolments or lecturer assignments.</p>
      </section>
      <JhelumSlotPlanner/>
      <AcademySchemeReview/>
      <IntakeReview key={school} school={school} tenant={user.tenantId!} programmes={programmes} modules={modules} director={user.role==='centre_director'}/>
      <div className="mb-4 grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">Find a programme<Input type="search" maxLength={120} className="mt-1 min-h-11" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/></label><label className="text-sm font-medium">Programme status<select className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3" value={status} onChange={e=>{setStatus(e.target.value);setPage(0);}}><option value="all">All statuses</option>{[...new Set(programmes.map(p=>p.status))].sort().map(value=><option key={value}>{value}</option>)}</select></label><p role="status" className="text-sm text-muted-foreground sm:col-span-2">{matches.length} of {programmes.length} recorded programmes shown</p></div>
      <div className="flex flex-col lg:flex-row gap-4">
        <div className={`space-y-2 ${selectedProgramme ? 'w-full lg:w-1/2' : 'w-full'}`}>
          {matches.slice(currentPage*20,currentPage*20+20).map((prog) => (
            <div
              key={prog.id}
              role="button" tabIndex={0} aria-pressed={selectedProgramme === prog.id}
              onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setSelectedProgramme(prog.id);}}}
              onClick={() => setSelectedProgramme(prog.id)}
              className={`surface-card p-4 cursor-pointer transition-default hover:shadow-lg ${selectedProgramme === prog.id ? 'ring-2 ring-primary' : ''}`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${prog.status === 'active' ? 'bg-primary/10' : prog.status === 'draft' ? 'bg-warning/10' : 'bg-secondary'}`}>
                    <BookOpen className={`w-4 h-4 ${prog.status === 'active' ? 'text-primary' : prog.status === 'draft' ? 'text-warning' : 'text-muted-foreground'}`} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[10px] font-bold bg-primary/10 text-primary px-1.5 py-0.5 rounded">{privateOutline(prog)?'Private outline':awardingBodyLabel(prog.awarding_body)}</span>
                      <span className="text-[10px] text-muted-foreground">{prog.level}</span>
                    </div>
                    <p className="text-sm font-semibold">{prog.title}</p>
                    <p className="break-words text-xs text-muted-foreground">{prog.course_number} {programmeSchool(prog.course_number)?.title}</p>
                    <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><Award className="w-3 h-3" /> {isIndependentPreparation(prog.awarding_body)?'Non-credit preparation':(prog.credits||0)+' credits'}</span>
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {prog.duration || '—'}</span>
                      <span className="flex items-center gap-1"><Users className="w-3 h-3" /> {counts?.counts.get(prog.id) ?? '—'}</span>
                    </div>
                  </div>
                </div>
                <StatusBadge status={prog.status} variant={prog.status === 'active' ? 'success' : prog.status === 'draft' ? 'warning' : 'neutral'} />
              </div>
            </div>
          ))}
          {matches.length>20&&<nav aria-label="Programme pages" className="flex flex-wrap items-center gap-2"><Button variant="outline" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}>Previous programmes</Button><span className="text-sm">Page {currentPage+1} of {last+1}</span><Button variant="outline" disabled={currentPage===last} onClick={()=>setPage(currentPage+1)}>Next programmes</Button></nav>}
          {matches.length === 0 && (
            <div className="surface-card p-12 text-center text-muted-foreground text-sm">{programmes.length?'No programmes match the filters':'No programmes found'}</div>
          )}
        </div>

        {selected && (
          <div className="w-full min-w-0 lg:w-1/2 surface-card p-3 sm:p-6 lg:sticky lg:top-20 self-start">
            <div className="flex items-center justify-between mb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-bold bg-primary/10 text-primary px-1.5 py-0.5 rounded">{privateOutline(selected)?'Private outline':awardingBodyLabel(selected.awarding_body)}</span>
                  <span className="text-[10px] text-muted-foreground">{selected.level}</span>
                </div>
                <h2 className="text-lg font-bold">{selected.title}</h2><Link className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-4" to="/case-files" state={{caseRecord:{kind:'course',record:selected.id,title:selected.title}}}>Case file</Link>
              </div>

            </div>

            <div className="grid grid-cols-3 gap-3 mb-4">
              <div className="surface-data p-3 rounded-lg text-center">
                <p className="text-lg font-bold text-primary">{counts?.counts.get(selected.id) ?? '—'}</p>
                <p className="text-[10px] text-muted-foreground">Visible active enrolments</p>
              </div>
              <div className="surface-data p-3 rounded-lg text-center">
                <p className="text-lg font-bold">{selectedModules.length}</p>
                <p className="text-[10px] text-muted-foreground">Modules</p>
              </div>
              <div className="surface-data p-3 rounded-lg text-center">
                <p className="text-lg font-bold">{isIndependentPreparation(selected.awarding_body)?'—':selected.credits||0}</p>
                <p className="text-[10px] text-muted-foreground">{isIndependentPreparation(selected.awarding_body)?'No award credits':'Credits'}</p>
              </div>
            </div>

            <Button className="mb-4 w-full sm:w-auto" variant="outline" asChild><Link to={contentPath+'?'+new URLSearchParams({programme:selected.id})}>Review programme delivery</Link></Button>
            <h3 className="text-sm font-semibold mb-2">Modules</h3>
            {!privateOutline(selected)&&<p className="mb-3 text-sm" role="status">{selectedModules.filter(m=>m.lecturer_id).length} of {selectedModules.length} modules have an assigned lecturer.</p>}
            {selected.modules_count!=null&&selected.modules_count!==selectedModules.length&&<p className="mb-3 text-sm" role="alert">The recorded module count differs from the visible modules. Review the curriculum before scheduling.</p>}
            <div className="space-y-1.5">
              {selectedModules.map((mod) => (
                <div key={mod.id} className="flex flex-wrap items-center justify-between p-2.5 surface-data rounded-lg">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium">{mod.title}</span><Link className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-4" to="/case-files" state={{caseRecord:{kind:'module',record:mod.id,title:mod.title}}}>Case file</Link>
                    <span className="text-[9px] text-muted-foreground">({isIndependentPreparation(selected.awarding_body)?'Non-credit':(mod.credits||0)+' credits'})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-muted-foreground">{mod.code || ''}</span>
                    <StatusBadge status={mod.status} variant={mod.status === 'active' ? 'success' : 'warning'} />
                  </div>
                  {privateOutline(selected)&&selected.status==='draft'&&mod.status==='draft'&&
                    <ProposedLesson code={selected.course_number} moduleCode={mod.code} title={mod.title}/>}
                  {!privateOutline(selected)&&selected.status==='active'&&mod.status==='active'&&
                    <ProposedLesson code={selected.course_number} title={mod.title}/>}
                  {!privateOutline(selected)&&<ModuleLecturerAssignment moduleId={mod.id} tenantId={mod.tenant_id} lecturerId={mod.lecturer_id} onSaved={()=>void refreshModules()}/>}
                  {!privateOutline(selected)&&selected.status==="active"&&mod.status==="active"&&user?.tenantId===mod.tenant_id&&<ModuleHistory tenant={mod.tenant_id} programme={selected.id} moduleId={mod.id}/>}
                </div>
              ))}
              {selectedModules.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-4">No modules assigned</p>
              )}
            </div>
            <p className="mt-4 text-xs text-muted-foreground">Students gain module access through an active enrolment in this programme. Live-class invitations are managed separately by teaching staff.</p>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
