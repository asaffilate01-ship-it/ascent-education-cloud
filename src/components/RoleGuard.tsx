import RecruitmentVerification from './auth/RecruitmentVerification';
import { Fragment } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Navigate, useLocation } from 'react-router-dom';
import type { UserRole } from '@/types/platform';
import { ROLE_HOME } from '@/contexts/AuthContext';
import {activeRoleVerified,canUseActiveRole} from '@/lib/roleMembership';

interface RoleGuardProps {
  children: React.ReactNode;
  allowed: UserRole[];
}

export default function RoleGuard({ children, allowed }: RoleGuardProps) {
  const { user, loading, setRole } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <main tabIndex={-1} className="min-h-dvh flex items-center justify-center bg-background">
        <div role="status" aria-live="polite">
          <div aria-hidden="true" className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full motion-safe:animate-spin" />
          <span className="sr-only">Verifying workspace access…</span>
        </div>
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // A second role on the account is not automatically the active workspace role.
  // The role selector offers verified memberships; server RLS remains authoritative.
  if (!activeRoleVerified(user)) {
    return <main tabIndex={-1} className="mx-auto max-w-xl p-6">
      <p role="alert">Your active role could not be verified. Refresh your account or contact your centre.</p>
    </main>;
  }
  if (user.role==='superadmin' && allowed.includes('admissions_admin') && /^\/admissions(?:\/(?:agent-referrals|applications))?\/?$/.test(location.pathname)) {
    return <main className="mx-auto max-w-xl space-y-4 px-5 py-16">
      <h1 className="text-xl font-bold">Admissions workspace</h1>
      <p>You are using Platform Owner. Admissions staff review applications and referrals in a separate centre workspace.</p>
      {user.roles.includes('admissions_admin')&&user.tenantId
        ? <button className="min-h-11 rounded-xl bg-primary px-4 text-primary-foreground" onClick={()=>setRole('admissions_admin')}>Switch to Admissions Admin</button>
        : <p role="status">Your account needs a centre Admissions Admin assignment to work in this queue.</p>}
      <a className="block min-h-11 py-3 underline" href="/landlord">Back to Platform Owner</a>
    </main>;
  }
  if (!canUseActiveRole(user,allowed)) {
    // Redirect to user's home based on their primary role
    const home = ROLE_HOME[user.role];
    if (!home || home === location.pathname.replace(/\/+$/, '')) {
      return <main tabIndex={-1} className="mx-auto max-w-xl p-6"><p role="alert">Your workspace is not available for the active role. Contact your centre to review access.</p></main>;
    }
    return <Navigate to={home} replace />;
  }

  if (import.meta.env.VITE_UNIPATHWAY_ADMISSIONS_RECEIPTS_ENABLED==='true' && user.role==='admissions_admin' && user.email?.toLowerCase()==='admin@unipathway.pk') {
    return <RecruitmentVerification key={user.id} admissions>{children}</RecruitmentVerification>;
  }
  return <Fragment key={JSON.stringify([user.id,user.tenantId,user.role,[...user.roles].sort()])}>{children}</Fragment>;
}
