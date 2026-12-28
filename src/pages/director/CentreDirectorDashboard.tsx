import DeliveryChecks from '@/components/DeliveryChecks';
import ApplicationReviewQueue from '@/components/admissions/ApplicationReviewQueue';
import {Link} from 'react-router-dom';
import {useAuth} from '@/contexts/AuthContext';
import DashboardLayout from '@/components/layout/DashboardLayout';
import StatCard from '@/components/ui/StatCard';
import StatusBadge from '@/components/ui/StatusBadge';
import { GraduationCap, Users, CreditCard, Shield, BookOpen, FileCheck, Handshake, BarChart3, TrendingUp, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useState, useMemo } from 'react';
import { useReducedMotion } from 'framer-motion';
import AddStudentModal from '@/components/modals/AddStudentModal';
import {invoiceMonths, attendanceWeeks, directorReport} from '@/lib/dashboardMetrics';
import {centreEnrolmentCoverage} from '@/lib/learning/centreEnrolmentCoverage';
import { useSupabaseQuery } from '@/hooks/useSupabaseQuery';
import { DashboardSkeleton } from '@/components/ui/Skeletons';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

export default function CentreDirectorDashboard() {
  const {user} = useAuth();
  return <DirectorWorkspace key={JSON.stringify([user?.id,user?.tenantId,user?.role,user?.roles])}/>;
}

function DirectorWorkspace() {
  const {user} = useAuth();
  const reduceMotion=useReducedMotion();
  const verified=!!user?.id&&!!user?.tenantId&&user.role==='centre_director'&&user.roles?.includes('centre_director');
  const scope = {enabled: verified, filters: [{column: 'tenant_id', operator: 'eq' as const, value: user?.tenantId}]};
  const [addStudentOpen, setAddStudentOpen] = useState(false);


  const { data: programmes, loading: progLoading, error: progError, refetch: progRefresh } = useSupabaseQuery('programmes', scope);
  const { data: applications, loading: appLoading, error: appError, refetch: appRefresh } = useSupabaseQuery('applications', scope);
  const { data: invoices, loading: invLoading, error: invError, refetch: invRefresh } = useSupabaseQuery('invoices', scope);
  const { data: attendance, loading: attLoading, error: attError, refetch: attRefresh } = useSupabaseQuery('attendance_records', scope);

  const enrolments=useSupabaseQuery('student_enrolments',{...scope,select:'id,tenant_id,programme_id,student_id,status',filters:[...(scope.filters||[]),{column:'status',operator:'eq',value:'active'}]});
  const revenueTrend = useMemo(() => invoiceMonths(invoices), [invoices]);
  const attendanceTrend = useMemo(() => attendanceWeeks(attendance), [attendance]);
  const exportReport = () => {
    const url = URL.createObjectURL(new Blob([directorReport(invoices)], {type: 'text/csv;charset=utf-8'}));
    const link = document.createElement('a'); link.href = url;
    link.download = `centre-invoice-summary-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const loading = enrolments.loading || progLoading || appLoading || invLoading || attLoading;
  if (!verified) return <DashboardLayout showShortcuts={false} title="Centre Director"><p role="alert">An active Centre Director role and a verified centre assignment are required.</p></DashboardLayout>;
  if (loading) return <DashboardLayout showShortcuts={false} title="Centre Director"><DashboardSkeleton /></DashboardLayout>;
  if (enrolments.error || progError || appError || invError || attError) return <DashboardLayout showShortcuts={false} title="Centre Director"><p role="alert">Dashboard data could not be loaded completely.</p><Button onClick={() => {void enrolments.refetch(); void progRefresh(); void appRefresh(); void invRefresh(); void attRefresh();}}>Retry dashboard</Button></DashboardLayout>;

  const coverage=centreEnrolmentCoverage(user.tenantId!,programmes,enrolments.data);
  const activeProgrammes = programmes.filter((p) => p.status === 'active');

  // Admissions funnel from real data
  const totalLeads = applications.length;
  const applied = applications.filter((a) => !['lead', 'contacted', 'qualified', 'lost'].includes(a.stage)).length;
  const offers = applications.filter((a) => ['conditional_offer', 'unconditional_offer'].includes(a.stage)).length;
  const deposits = applications.filter((a) => a.stage === 'deposit_paid').length;
  const enrolled = applications.filter((a) => a.stage === 'enrolled').length;

  const funnelStages = [
    { stage: 'Leads', count: totalLeads, pct: totalLeads ? 100 : 0 },
    { stage: 'Applications', count: applied, pct: totalLeads ? Math.round((applied / totalLeads) * 100) : 0 },
    { stage: 'Offers', count: offers, pct: totalLeads ? Math.round((offers / totalLeads) * 100) : 0 },
    { stage: 'Deposits', count: deposits, pct: totalLeads ? Math.round((deposits / totalLeads) * 100) : 0 },
    { stage: 'Enrolled', count: enrolled, pct: totalLeads ? Math.round((enrolled / totalLeads) * 100) : 0 },
  ];

  const totalBilled = invoices.reduce((s, i) => s + Number(i.amount), 0);
  const totalCollected = invoices.reduce((s, i) => s + Number(i.paid), 0);
  const outstanding = invoices.filter(i=>i.status!=='refunded').reduce((sum,i)=>sum+Math.max(0,Number(i.amount)-Number(i.paid)),0);
  const overdueCount = invoices.filter((i) => i.status === 'overdue').length;
  const commissions = invoices.filter((i) => i.type === 'commission').reduce((s, i) => s + Number(i.amount), 0);

  return (
    <DashboardLayout
      title="Centre Director"
      subtitle="Admissions, teaching and centre operations"
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={()=>{void enrolments.refetch();void progRefresh();void appRefresh();void invRefresh();void attRefresh();}}>Refresh dashboard</Button>
          <Button size="sm" variant="outline" onClick={exportReport}>Download invoice summary</Button>
          <Button size="sm" onClick={() => setAddStudentOpen(true)}>+ Add Student</Button>
        </div>
      }
    >
      <section aria-label="Next actions" className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/director/admissions" className="rounded-xl border bg-card p-5 hover:bg-accent"><h2 className="font-semibold">Review admissions</h2><p className="mt-2 text-sm text-muted-foreground">{applications.filter(a=>['lead','applied','documents_submitted'].includes(a.stage)).length} application(s) awaiting initial review. {deposits} at deposit-paid stage need enrolment checks.</p></Link>
        <Link to="/director/finance" className="rounded-xl border bg-card p-5 hover:bg-accent"><h2 className="font-semibold">Follow up payments</h2><p className="mt-2 text-sm text-muted-foreground">{overdueCount} invoice(s) marked overdue. Check the payer and any government or employer funding before contacting learners.</p></Link>
        <Link to="/director/schedule" className="rounded-xl border bg-card p-5 hover:bg-accent"><h2 className="font-semibold">Check teaching cover</h2><p className="mt-2 text-sm text-muted-foreground">Review the timetable and assigned teaching staff.</p></Link>
        <Link to="/director/assessment-management" className="rounded-xl border bg-card p-5 hover:bg-accent"><h2 className="font-semibold">Review marking allocations</h2><p className="mt-2 text-sm text-muted-foreground">Check submitted work, marker assignments and independent quality approval.</p></Link>
      </section>
      <div className="grid min-w-0 grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <StatCard label="Total Students" value={coverage?String(coverage.learners):"Unavailable"} change="Visible active learner records" changeType="neutral" icon={GraduationCap} />
        <StatCard label="Active Programmes" value={String(activeProgrammes.length)} icon={BookOpen} />
        <StatCard label="Paid on invoices" value={`Rs.${totalCollected.toLocaleString()}`} icon={CreditCard} />
        <StatCard label="Invoices" value={String(invoices.length)} icon={FileCheck} />
      </div>
      <section aria-label="Centre enrolment verification" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4 text-sm"><p role="status" className="min-w-0 flex-1 text-muted-foreground">{coverage?coverage.enrolments+' visible active enrolment records. Each learner is counted once in the centre and once within each programme they attend. Counts are limited by authorised visibility and do not establish paid fees or course completion.':'Active learner and programme references could not be fully verified. Counts are unavailable; no stored counters have been substituted.'}</p><Button variant="outline" onClick={()=>{void enrolments.refetch();void progRefresh();}}>Recheck learner counts</Button></section>
      <DeliveryChecks/>
      <ApplicationReviewQueue kind="student" />
      <ApplicationReviewQueue kind="lecturer" />
      <nav aria-label="Centre launch actions" className="mb-4 flex flex-wrap gap-2">{[["Centre launch plan","/director/readiness"],["Compare school records","/director/programmes"],["Review tutor applications","/office/recruitment"],["Check trial requests","/admissions/trial-requests"]].map(([label,to])=><Link key={to} to={to} className="inline-flex min-h-11 items-center rounded-xl border bg-card px-4 text-sm font-semibold hover:bg-accent">{label}</Link>)}</nav>
      <section aria-label="Academic quality and delivery readiness" className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[
       ['Qualification and board compliance','/director/compliance','OTHM, Qualifi, ATHE, Pearson, Cambridge, Pakistan and vocational approval evidence.'],
       ['Course and language content','/director/course-content','Verify real programme/module coverage and IELTS, languages, teaching sources and licences.'],
       ['Teams and cloud lab readiness','/director/tech-lab-access','Approve technology modules and learner-specific grants; Microsoft Graph and cloud lab providers need separate activation.'],
       ['Admission allocations','/director/allocations','Check KYC, offers, funding, correct modules, schedules and physical identity cards.']
      ].map(([title,to,description])=><Link key={to} to={to} className="rounded-xl border bg-card p-4 hover:bg-accent"><h2 className="font-semibold">{title}</h2><p className="mt-2 text-sm text-muted-foreground">{description}</p></Link>)}</section>


      <div className="grid lg:grid-cols-3 gap-4 mb-6">
        <div className="surface-card min-w-0 p-3 sm:p-5">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-primary" /> Active Programmes
          </h3>
          <div className="space-y-2">
            {activeProgrammes.map((p) => (
              <div key={p.id} className="flex flex-wrap items-start justify-between gap-2 py-1.5 border-b border-border/30 last:border-0">
                <div>
                  <p className="text-sm font-medium">{p.title}</p>
                  <p className="text-xs text-muted-foreground">{p.awarding_body} · {coverage?.byProgramme.get(p.id)??'Unavailable'} active learners</p>
                </div>
                <StatusBadge status="Active" variant="success" />
              </div>
            ))}
            {activeProgrammes.length === 0 && <p className="text-sm text-muted-foreground">No active programmes</p>}
          </div>
        </div>

        <div className="surface-card min-w-0 p-3 sm:p-5">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-primary" /> Admissions stage summary
          </h3>
          <p className="mb-3 text-xs text-muted-foreground">Current recorded stages, not a historical conversion rate. Percentages use all loaded applications as the denominator.</p>
          <div className="space-y-2">
            {funnelStages.map((s) => (
              <div key={s.stage}>
                <div className="flex justify-between text-sm mb-1">
                  <span>{s.stage}</span>
                  <span className="font-medium">{s.count} ({s.pct}%)</span>
                </div>
                <div className="w-full h-2 bg-border rounded-full">
                  <div className="h-full bg-primary rounded-full transition-default" style={{ width: `${s.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="surface-card min-w-0 p-3 sm:p-5">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-primary" /> Invoice summary
          </h3>
          <p className="mb-3 text-xs text-muted-foreground">All loaded centre invoices are included, including commission records. Paid amounts are recorded against invoices and do not confirm bank reconciliation or recognised revenue.</p>
          <div className="space-y-3">
            {[
              { label: 'Total Billed', value: `Rs.${totalBilled.toLocaleString()}` },
              { label: 'Collected', value: `Rs.${totalCollected.toLocaleString()}` },
              { label: 'Outstanding', value: `Rs.${outstanding.toLocaleString()}`, sub: `${overdueCount} overdue` },
              { label: 'Commissions', value: `Rs.${commissions.toLocaleString()}` },
            ].map((f) => (
              <div key={f.label} className="flex flex-wrap items-center justify-between gap-2 py-1">
                <div>
                  <p className="text-sm">{f.label}</p>
                  {f.sub && <p className="text-xs text-muted-foreground">{f.sub}</p>}
                </div>
                <span className="min-w-0 break-words text-sm font-semibold tabular-nums">{f.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-2 gap-4 mb-6">
        <div className="surface-card min-w-0 p-3 sm:p-5">
          <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" /> Invoice totals by issue month
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={revenueTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
              <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => `Rs.${(v/1000).toFixed(0)}k`} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))' }} formatter={(v: number) => [`Rs.${v.toLocaleString()}`, '']} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Area isAnimationActive={!reduceMotion} type="monotone" dataKey="billed" name="Billed" fill="hsl(var(--muted-foreground))" stroke="hsl(var(--muted-foreground))" fillOpacity={0.2} />
              <Area type="monotone" dataKey="collected" name="Collected" fill="hsl(var(--primary))" stroke="hsl(var(--primary))" fillOpacity={0.4} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="surface-card min-w-0 p-3 sm:p-5">
          <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-primary" /> Attendance Rate
          </h3>
          {attendanceTrend.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={attendanceTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="week" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => `${v}%`} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))' }} formatter={(v: number) => [`${v}%`, 'Rate']} />
                <Bar isAnimationActive={!reduceMotion} dataKey="rate" name="Attendance %" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-10">No attendance data yet</p>
          )}
        </div>
      </div>

      <AddStudentModal open={addStudentOpen} onOpenChange={setAddStudentOpen} />
    </DashboardLayout>
  );
}
