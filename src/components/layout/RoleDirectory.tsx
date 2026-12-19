import {useState} from 'react';
import {Link} from 'react-router-dom';
import {ROLE_HOME, ROLE_LABELS, useAuth} from '@/contexts/AuthContext';
import {KNOWN_UNIPATHWAY_ROLES,activeRoleVerified} from '@/lib/roleMembership';
import {roleDashboardGuide} from '@/lib/dashboardRoleExperience';
import {DASHBOARD_SHORTCUTS} from '@/lib/dashboardNavigation';
import {Input} from '@/components/ui/input';

export default function RoleDirectory(){
 const {user}=useAuth();
 const [filter,setFilter]=useState('');
 const [mine,onlyMine]=useState(false);
 if(!user||!activeRoleVerified(user))return null;
 const roles=KNOWN_UNIPATHWAY_ROLES.filter(r=>(!mine||user.roles.includes(r))&&
 [ROLE_LABELS[r],r,roleDashboardGuide[r].summary,...DASHBOARD_SHORTCUTS[r].map(s=>s[0])].join(' ').toLowerCase().includes(filter.trim().toLowerCase()))
 .sort((a,b)=>Number(user.roles.includes(b))-Number(user.roles.includes(a)));
 return <details className="rounded-2xl border bg-card" id="role-directory">
 <summary className="cursor-pointer p-4 text-sm font-semibold">Dashboard directory · {KNOWN_UNIPATHWAY_ROLES.length} roles</summary>
 <div className="px-4 pb-4">
 <p className="mb-3 text-sm text-muted-foreground">Your current dashboard is {ROLE_LABELS[user.role]}. Use the account menu to switch between assigned roles.</p>
 <div className="flex flex-wrap items-center gap-3"><Input className="min-h-11 max-w-md" type="search" aria-label="Find a dashboard or task" placeholder="Search by role or task" value={filter} onChange={e=>setFilter(e.target.value)}/>
 <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={mine} onChange={e=>onlyMine(e.target.checked)}/>My roles only</label></div>
 <p aria-live="polite" className="my-3 text-xs text-muted-foreground">{roles.length} matching dashboards</p>
 <ul className="divide-y">{roles.map(r=><li key={r} className="grid gap-1 py-3 sm:grid-cols-[13rem_1fr_8rem] sm:items-start sm:gap-4">
 <strong className="text-sm">{ROLE_LABELS[r]}</strong><span className="text-sm">{roleDashboardGuide[r].summary}</span>
 {r===user.role?<Link className="min-h-11 text-sm font-semibold text-primary underline" to={ROLE_HOME[r]}>Open dashboard</Link>:<span className="text-xs text-muted-foreground">{user.roles.includes(r)?'Assigned':'Unassigned'}</span>}</li>)}</ul></div></details>
}
