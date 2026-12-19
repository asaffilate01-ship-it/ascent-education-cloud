import { franchiseManagementEnabled } from '@/lib/franchiseRelease';
import ApplicationReviewQueue from '@/components/admissions/ApplicationReviewQueue';
import {Link} from 'react-router-dom';
import {invoiceMonths, directorReport} from '@/lib/dashboardMetrics';
import {ownerEnrolmentCoverage} from '@/lib/learning/ownerEnrolmentCoverage';
import {downloadText} from '@/lib/downloadText';
import DashboardLayout from '@/components/layout/DashboardLayout';
import StatCard from '@/components/ui/StatCard';
import StatusBadge from '@/components/ui/StatusBadge';
import DataTable from '@/components/ui/DataTable';
import { Building2, Users, CreditCard, GraduationCap, Shield, Zap, Server, Clock, AlertTriangle, CheckCircle, FileText, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSupabaseQuery } from '@/hooks/useSupabaseQuery';
import { DashboardSkeleton } from '@/components/ui/Skeletons';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { useMemo } from 'react';
import {useAuth} from '@/contexts/AuthContext';


const statusVariant = (s: string) => {
  if (s === 'active') return 'success' as const;
  if (s === 'onboarding') return 'info' as const;
  return 'danger' as const;
};

export default function LandlordDashboard() {
  const {user}=useAuth();
  const verified=!!user?.id&&user.role==='superadmin'&&user.roles?.includes('superadmin');
  const { data: tenants, loading: tLoading, error: tError, refetch } = useSupabaseQuery('tenants', {
    enabled:verified,
    orderBy: { column: 'created_at', ascending: false },
  });
  const { data: invoices, loading: iLoading, error: iError, refetch: refreshInvoices } = useSupabaseQuery('invoices',{enabled:verified});
  const { data: applications, loading: aLoading, error: aError, refetch: refreshApplications } = useSupabaseQuery('applications',{enabled:verified});

  const enrolments=useSupabaseQuery('student_enrolments',{enabled:verified,select:'id,tenant_id,student_id,status',filters:[{column:'status',operator:'eq',value:'active'}]});
  const learnerCoverage=useMemo(()=>!verified||tLoading||tError||enrolments.loading||enrolments.error?null:ownerEnrolmentCoverage(tenants,enrolments.data),[verified,tLoading,tError,tenants,enrolments.loading,enrolments.error,enrolments.data]);
  const invoiceTrend = useMemo(() => invoiceMonths(invoices), [invoices]);
  const enrolmentTrend = useMemo(() => {
    const months = [...new Set(applications.map(a => a.created_at.slice(0, 7)))].sort();
    return months.map(month => {
      const records = applications.filter(a => a.created_at.slice(0, 7) === month);
      return {month, applications: records.length, enrolled: records.filter(a => a.stage === 'enrolled').length};
    });
  }, [applications]);

  const loading = tLoading || iLoading || aLoading;
  if(!verified)return <DashboardLayout title="Platform overview"><p role="alert">An active, globally verified Platform Owner role is required. No centre data was requested.</p></DashboardLayout>;
  if (loading) return <DashboardLayout title="Platform overview"><DashboardSkeleton /></DashboardLayout>;
  if (tError || iError || aError) return <DashboardLayout title="Platform overview"><p role="alert">Platform records could not be loaded completely.</p><Button onClick={() => {void refetch(); void refreshInvoices(); void refreshApplications(); void enrolments.refetch();}}>Retry platform records</Button></DashboardLayout>;

  const totalMRR = tenants.reduce((s, t) => s + Number(t.monthly_revenue || 0), 0);
  const activeTenants = tenants.filter(t => t.status === 'active').length;

  const columns = [
    { key: 'name', label: 'Centre', render: (t: any) => (
      <div>
        <p className="text-sm font-medium">{t.name}</p>
        <p className="text-xs text-muted-foreground">Centre reference: {t.slug}</p>
      </div>
    )},
    { key: 'plan', label: 'Plan', render: (t: any) => (
      <span className={`text-xs font-medium capitalize px-2 py-0.5 rounded ${
        t.plan === 'enterprise' ? 'bg-primary/10 text-primary' :
        t.plan === 'professional' ? 'bg-success/10 text-success' :
        'bg-secondary text-muted-foreground'
      }`}>{t.plan}</span>
    )},
    { key: 'status', label: 'Status', render: (t: any) => <StatusBadge status={t.status} variant={statusVariant(t.status)} /> },
    { key: 'students_count', label: 'Visible active learners', render: (t: any) => <span className="font-medium">{learnerCoverage?.byCentre.get(t.id)?.activeLearners.toLocaleString()??'Unavailable'}</span> },
    { key: 'monthly_revenue', label: 'Recorded MRR', render: (t: any) => <span className="font-medium text-primary">Rs.{Number(t.monthly_revenue || 0).toLocaleString()}</span> },
    { key: 'created_at', label: 'Joined', render: (t: any) => new Date(t.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) },
  ];

  // Revenue by plan
  const planBreakdown = ['enterprise', 'professional', 'starter'].map(plan => {
    const filtered = tenants.filter(t => t.plan === plan);
    const mrr = filtered.reduce((s, t) => s + Number(t.monthly_revenue || 0), 0);
    return { plan, tenants: filtered.length, mrr, pct: totalMRR ? Math.round((mrr / totalMRR) * 100) : 0 };
  });

  return (
    <DashboardLayout
      title="UniPathway — Platform Owner"
      subtitle="All centres, recorded operations and verified platform controls"
      actions={
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={()=>{void refetch();void refreshInvoices();void refreshApplications();void enrolments.refetch();}}>Refresh platform records</Button>
          <Button variant="outline" size="sm" onClick={() => downloadText('platform-invoice-summary.csv', directorReport(invoices), 'text/csv;charset=utf-8')}><FileText className="w-3.5 h-3.5 mr-1.5" />Export invoice summary</Button>
          <Button asChild size="sm" variant="outline"><Link to="/landlord/january">January planning</Link></Button>
          <Button asChild size="sm"><Link to="/landlord/centres">Manage centres</Link></Button>
          {franchiseManagementEnabled() && <Button asChild variant="outline" size="sm"><Link to="/landlord/franchises">Franchise planning</Link></Button>}
        </div>
      }
    >
      <section className="my-5 space-y-3 rounded-xl border bg-card p-4 sm:p-5"><h2 className="font-semibold">Centre security and facilities</h2><p className="text-sm text-muted-foreground">Select an authorised centre context. Hardware and hosted security activation must be verified independently.</p><div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link to="/security">CCTV viewing</Link></Button><Button asChild variant="outline"><Link to="/security/operations">Security command</Link></Button><Button asChild variant="outline"><Link to="/security/facilities">Facilities and access cards</Link></Button></div></section>
      <ApplicationReviewQueue kind="student" />
      <ApplicationReviewQueue kind="lecturer" />
      <section aria-label="Next actions" className="mb-6 grid gap-3 sm:grid-cols-3">
        <Link to="/landlord/centres" className="rounded-xl border bg-card p-5 hover:bg-accent"><h2 className="font-semibold">Review centre onboarding</h2><p className="mt-2 text-sm text-muted-foreground">{tenants.filter(t=>t.status==='onboarding').length} centre(s) recorded as onboarding. Create or update centre records in the dedicated management view.</p></Link>
        <Link to="/landlord/readiness" className="rounded-xl border bg-card p-5 hover:bg-accent"><h2 className="font-semibold">Check launch readiness</h2><p className="mt-2 text-sm text-muted-foreground">Review evidence and outstanding setup before launching a centre.</p></Link>
        <Link to="/landlord/infrastructure" className="rounded-xl border bg-card p-5 hover:bg-accent"><h2 className="font-semibold">Review integrations</h2><p className="mt-2 text-sm text-muted-foreground">Inspect provider configuration. Live monitoring is not connected.</p></Link>
      </section>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total Centres" value={tenants.length} change={`${activeTenants} active`} changeType="positive" icon={Building2} />
        <StatCard label="Visible active learner–centre memberships" value={learnerCoverage?.activeCentreLearners.toLocaleString()??'Unavailable'} icon={GraduationCap} />
        <StatCard label="Recorded monthly revenue (unreconciled)" value={`Rs.${totalMRR.toLocaleString()}`} icon={CreditCard} />
        <StatCard label="Platform Health" value="Unverified" change="Monitoring not connected" changeType="neutral" icon={Shield} />
      </div>

      <section aria-label="Learner count verification" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4 text-sm"><p role="status" className="min-w-0 flex-1 text-muted-foreground">{enrolments.loading?'Checking active enrolment references…':learnerCoverage?`${learnerCoverage.activeEnrolments} visible active enrolment records. Each learner is counted once per centre, not once globally. ${learnerCoverage.differentCounters} stored centre counters differ from the visible counts; ${learnerCoverage.unknownCounters} counters are unavailable. RLS may limit visibility; this is not a complete census or paid-seat reconciliation.`:'Active learner records could not be verified. Counts are unavailable; cached centre counters are not substituted.'}</p><Button variant="outline" disabled={enrolments.loading} onClick={()=>{void refetch();void enrolments.refetch();}}>Recheck learner counts</Button></section>
      <div className="grid lg:grid-cols-3 gap-4 mb-6">
        <div className="surface-card p-5">
          <h3 className="text-sm font-semibold mb-3">Recorded revenue by plan (not reconciled)</h3>
          <div className="space-y-3">
            {planBreakdown.map((p) => (
              <div key={p.plan}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium capitalize">{p.plan}</span>
                  <span className="text-muted-foreground">{p.tenants} centres · Rs.{p.mrr.toLocaleString()}/mo</span>
                </div>
                <div className="w-full h-2 bg-border rounded-full">
                  <div className="h-full bg-primary rounded-full transition-default" style={{ width: `${p.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="surface-card p-5">
          <h3 className="text-sm font-semibold mb-3">Onboarding Pipeline</h3>
          <div className="space-y-2">
            {tenants.filter(t => t.status === 'onboarding').map((t) => (
              <div key={t.id} className="flex items-center justify-between py-2 border-b border-border/30 last:border-0">
                <div>
                  <p className="text-sm font-medium">{t.name}</p>
                  <p className="text-xs text-muted-foreground">{t.plan} plan</p>
                </div>
                <StatusBadge status="Onboarding" variant="info" />
              </div>
            ))}
            {tenants.filter(t => t.status === 'onboarding').length === 0 && (
              <p className="text-xs text-muted-foreground py-4 text-center">No centres onboarding</p>
            )}
          </div>
        </div>

        <div className="surface-card p-5">
          <h3 className="text-sm font-semibold mb-3">Platform Alerts</h3>
          <div className="space-y-2">
            {tenants.filter(t => t.status === 'suspended').map((t) => (
              <div key={t.id} className="flex items-start gap-2 py-1.5">
                <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-destructive" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs">{t.name} subscription suspended</p>
                </div>
              </div>
            ))}
            {tenants.filter(t => t.status === 'suspended').length === 0 && (
              <div className="flex items-center gap-2 py-2">
                <CheckCircle className="w-3.5 h-3.5 text-success" />
                <p className="text-xs text-muted-foreground">No suspended centres in these records</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-2 gap-4 mb-6">
        <div className="surface-card p-5">
          <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" /> Recorded paid totals by invoice month
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={invoiceTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
              <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" tickFormatter={(v) => `Rs.${(v/1000).toFixed(0)}k`} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))' }} formatter={(v: number) => [`Rs.${v.toLocaleString()}`, 'Recorded paid']} />
              <Line type="monotone" dataKey="collected" name="Recorded paid" stroke="hsl(var(--primary))" strokeWidth={2.5} dot={{ r: 3, fill: 'hsl(var(--primary))' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="surface-card p-5">
          <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <GraduationCap className="w-4 h-4 text-primary" /> Current application status by creation month
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={enrolmentTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
              <YAxis tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))' }} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="applications" name="Applications" fill="hsl(var(--muted-foreground))" radius={[3, 3, 0, 0]} />
              <Bar dataKey="enrolled" name="Enrolled" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold">All Centres · <Link className="underline" to="/landlord/centres">Manage</Link></h2>
        <p className="text-xs text-muted-foreground">{tenants.length} registered</p>
      </div>
      <DataTable columns={columns} data={tenants} />

      <div className="grid lg:grid-cols-2 gap-4 mt-6">
        <div className="surface-card p-5">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <Zap className="w-4 h-4 text-primary" /> Subscription plan reference (not confirmed offers)
          </h3>
          <div className="space-y-3">
            {[
              { name: 'Starter', price: 'Rs.80,000/mo', features: 'Up to 50 students · Basic LMS · 1 Admin · Email support' },
              { name: 'Professional', price: 'Rs.200,000/mo', features: 'Up to 500 students · Full LMS + Video + QA · 5 Admins · Agent portal · Custom branding' },
              { name: 'Enterprise', price: 'Rs.400,000/mo', features: 'Unlimited · Full platform · Custom domain · API access · White-label · SLA' },
            ].map((plan) => (
              <div key={plan.name} className="surface-data p-3 rounded-lg">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-semibold">{plan.name}</span>
                  <span className="text-sm font-bold text-primary">{plan.price}</span>
                </div>
                <p className="text-xs text-muted-foreground">{plan.features}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="surface-card p-5">
          <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <Server className="w-4 h-4 text-primary" /> Infrastructure
          </h3>
          <div className="space-y-2">
            {[
              { label: 'Service monitoring', value: 'Not connected', ok: false },
              { label: 'Provider readiness', value: 'Requires verification', ok: false },
            ].map((i) => (
              <div key={i.label} className="flex items-center justify-between py-1">
                <span className="text-sm text-muted-foreground">{i.label}</span>
                <span className="text-xs font-medium flex items-center gap-1 text-muted-foreground">
                  {i.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
