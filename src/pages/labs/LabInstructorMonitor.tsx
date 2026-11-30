import { db } from '@/lib/db';
import DashboardLayout from '@/components/layout/DashboardLayout';
import StatCard from '@/components/ui/StatCard';
import StatusBadge from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/button';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Monitor, Users, Hand, Clock } from 'lucide-react';

export default function LabInstructorMonitor() {
  const [sessions, setSessions] = useState<any[]>([]);
  const [help, setHelp] = useState<any[]>([]);
  const [state, setState] = useState<'loading'|'ready'|'error'>('loading');
  const [updated, setUpdated] = useState('');
  useEffect(() => {
    let active = true, pending = false;
    async function load() {
      if (!active || pending) return;
      pending = true;
      try {
        const [a,b] = await Promise.all([
          db.from('lab_sessions').select('*,lab_templates(title)').in('status',['ready','active','paused']).order('last_activity_at',{ascending:false}),
          db.from('lab_help_requests').select('*').in('status',['waiting','claimed','assisting']).order('requested_at')
        ]);
        if (!active) return;
        if (a.error || b.error) throw new Error('Lab monitor unavailable');
        setSessions(a.data || []); setHelp(b.data || []);
        setUpdated(new Date().toLocaleTimeString()); setState('ready');
      } catch {
        if (active) { setSessions([]); setHelp([]); setState('error'); }
      } finally { pending = false; }
    }
    void load();
    const timer = setInterval(load, 5000);
    return () => { active = false; clearInterval(timer); };
  }, []);
  return <DashboardLayout title="Live Lab Monitor" subtitle="Monitor managed workspace activity and help requests">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <p role="status" className="text-sm text-muted-foreground">{state === 'loading' ? 'Checking lab sessions…' : state === 'error' ? 'Lab data unavailable. Retrying automatically.' : 'Last refreshed '+updated+' · updates every 5 seconds'}</p>
      <Button asChild variant="outline"><Link to="/labs/teach">Open live teaching console</Link></Button>
    </div>
    {state === 'ready' && <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <StatCard label="Active sessions" value={sessions.filter(x=>x.status==='active').length} icon={Users}/>
        <StatCard label="Help queue" value={help.filter(x=>x.status==='waiting').length} icon={Hand}/>
        <StatCard label="Paused" value={sessions.filter(x=>x.status==='paused').length} icon={Clock}/>
        <StatCard label="Sessions" value={sessions.length} icon={Monitor}/>
      </div>
      {!sessions.length && <p className="rounded-xl border bg-card p-5 text-sm">No active managed lab sessions.</p>}
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">{sessions.map(s=>{
        const h=help.find(x=>x.session_id===s.id);
        return <article key={s.id} className="surface-card p-4">
          <div className="flex justify-between gap-2"><div><p className="text-label">{s.lab_templates?.title||'Practical Lab'}</p><h3 className="font-semibold mt-1">Student session</h3><p className="text-xs text-muted-foreground mt-1">Attempt {s.attempt_no} · {s.minutes_used} min used</p></div><StatusBadge status={h?'Help requested':s.status} variant={h?'warning':'info'}/></div>
          <p className="mt-3 text-xs text-muted-foreground">Workspace screen sharing and remote assistance require a connected provider.</p>
        </article>;
      })}</div>
    </>}
  </DashboardLayout>;
}
