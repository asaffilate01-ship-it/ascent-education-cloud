import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Download, Grid2X2, Moon, MoreHorizontal, Sun, UserRoundCog } from 'lucide-react';
import { useAuth, ROLE_LABELS, ROLE_HOME } from '@/contexts/AuthContext';
import { useTheme } from '@/hooks/useTheme';
import { activeRoleVerified } from '@/lib/roleMembership';
import { otherWorkspaceRoles } from '@/lib/dashboardRoleExperience';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export default function WorkspaceOptions() {
  const { user, setRole } = useAuth();
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const verified = !!user && activeRoleVerified(user);
  const memberships = user?.roles?.join(',');
  const otherRoles = otherWorkspaceRoles(user);

  useEffect(() => { setOpen(false); }, [location.key, user?.id, user?.tenantId, user?.role, memberships]);

  return <DropdownMenu open={open} onOpenChange={setOpen}>
    <DropdownMenuTrigger asChild>
      <button type="button" aria-label="Workspace options" className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-border/60 bg-background p-[8px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
        <MoreHorizontal className="size-[20px]" aria-hidden="true" />
      </button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" collisionPadding={12} sideOffset={8} className="z-[60] max-h-[var(--radix-dropdown-menu-content-available-height)] w-72 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-xl p-2 [overflow-wrap:anywhere]">
      {verified && <>
        <DropdownMenuLabel className="px-3 py-2">
          <span className="block text-sm font-semibold">{user.name || 'Your workspace'}</span>
          <span className="mt-1 block text-xs font-normal text-muted-foreground">{user.role === 'superadmin' ? 'Platform Owner' : ROLE_LABELS[user.role]}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="min-h-11 gap-3 rounded-lg px-3 py-2">
          <Link to="/workspace"><Grid2X2 className="size-4 shrink-0" aria-hidden="true" /><span>All services</span></Link>
        </DropdownMenuItem>
        {user.role === 'student' && <DropdownMenuItem asChild className="min-h-11 gap-3 rounded-lg px-3 py-2">
          <Link to="/student/downloads"><Download className="size-4 shrink-0" aria-hidden="true" /><span>Saved learning</span></Link>
        </DropdownMenuItem>}
        {!!otherRoles.length && <>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="px-3 py-2 text-xs text-muted-foreground">Switch workspace</DropdownMenuLabel>
          {otherRoles.map(role=><DropdownMenuItem key={role} className="min-h-11 gap-3 rounded-lg px-3 py-2" onSelect={()=>{
            if(!otherWorkspaceRoles(user).includes(role)||!ROLE_HOME[role])return;
            setOpen(false);setRole(role);navigate(ROLE_HOME[role],{replace:true});
          }}><UserRoundCog className="size-4 shrink-0" aria-hidden="true"/><span>Switch to {role==='superadmin'?'Platform Owner':ROLE_LABELS[role]}</span></DropdownMenuItem>)}
        </>}
        <DropdownMenuSeparator />
      </>}
      <DropdownMenuItem onSelect={toggleTheme} className="min-h-11 gap-3 rounded-lg px-3 py-2">
        {theme === 'dark' ? <Sun className="size-4 shrink-0" aria-hidden="true" /> : <Moon className="size-4 shrink-0" aria-hidden="true" />}
        <span>{theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}</span>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;
}
