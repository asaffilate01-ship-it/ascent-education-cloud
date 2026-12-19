import { clearCourseworkResumeHints, setLearningAccount } from '@/lib/learning/offlineLessons';
import { disableNativePush } from '@/lib/nativePush';
import { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { UserRole } from '@/types/platform';
import {demoIdentityAllowed} from '@/lib/demoAccess';
import {verifiedRoleMemberships} from '@/lib/roleMembership';
import {INSTITUTIONAL_AUTH_ENABLED,institutionalAssurance} from '@/lib/institutionalAuth';
import type { User, Session } from '@supabase/supabase-js';

interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  roles: UserRole[];
  tenantId?: string;
  avatarUrl?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  session: Session | null;
  loading: boolean;
  setRole: (role: UserRole) => void;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const ROLE_LABELS: Record<UserRole, string> = {
  superadmin: 'Platform Owner',
  centre_director: 'Centre Director',
  admissions_admin: 'Admissions Admin',
  office_admin: 'Office Administrator',
  hr_officer: 'HR Officer',
  secretary: 'Secretary',
  lecturer: 'Lecturer',
  assessor: 'Assessor',
  programme_leader: 'Programme Leader',
  iqa_officer: 'IQA / QA Officer',
  awarding_body_eqa: 'Awarding Body / EQA',
  welfare_officer: 'Welfare Officer',
  security_officer: 'Security Officer',
  exams_officer: 'Exams Officer',
  finance_officer: 'Finance Officer',
  marketing_officer: 'Marketing Officer',
  agent: 'Agent',
  student: 'Student',
  parent_guardian: 'Parent / Guardian',
  university_partner: 'University Partner',
  employer_partner: 'Employer Partner',
};

export const ROLE_HOME: Record<UserRole, string> = {
  superadmin: '/landlord',
  centre_director: '/director',
  admissions_admin: '/admissions',
  office_admin: '/office',
  hr_officer: '/office',
  secretary: '/office',
  lecturer: '/lecturer',
  assessor: '/assessor',
  programme_leader: '/programme',
  iqa_officer: '/qa',
  awarding_body_eqa: '/eqa',
  welfare_officer: '/health',
  security_officer: '/security',
  exams_officer: '/exams',
  finance_officer: '/finance',
  marketing_officer: '/marketing',
  agent: '/agent',
  student: '/student',
  parent_guardian: '/parent',
  university_partner: '/partner',
  employer_partner: '/employer',
};

async function fetchAuthUser(supaUser: User): Promise<AuthUser> {
  if(!demoIdentityAllowed(supaUser.email))throw Error('Demonstration account requires an isolated demo project');
  // Institutional mode must not bootstrap or assign access from public signup metadata.
  if(!INSTITUTIONAL_AUTH_ENABLED){try { await (supabase.rpc as any)('ensure_my_account'); } catch { /* non-blocking */ }}
  else {
    const {data,error}=await supabase.auth.getUser();
    const verified=data?.user;
    const assurance=await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if(error||!verified||verified.id!==supaUser.id||assurance.error||!institutionalAssurance(verified.email,!!verified.email_confirmed_at,assurance.data?.currentLevel))throw Error('Verified institutional MFA session required');
    const access=await (supabase.rpc as any)('unipathway_institutional_access');
    if(access.error||access.data!==true)throw Error('Approved institutional account required');
  }
  // Fetch profile
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('full_name, tenant_id, avatar_url')
    .eq('user_id', supaUser.id)
    .single();
  if (profileError || !profile) throw Error('Profile could not be verified');

  // A failed user_roles lookup, empty membership or unknown role never becomes student access.
  const { data: rolesData, error: rolesError } = await supabase
    .from('user_roles')
    .select('role,tenant_id')
    .eq('user_id', supaUser.id);
  if (rolesError) throw Error('Role membership could not be verified');
  const roles = verifiedRoleMemberships(rolesData, profile.tenant_id);
  // An explicit, verified global owner membership takes precedence over centre roles.
  const primaryRole = roles.includes('superadmin') ? 'superadmin' : roles[0];

  return {
    id: supaUser.id,
    name: profile?.full_name || supaUser.email || 'User',
    email: supaUser.email || '',
    role: primaryRole,
    roles,
    tenantId: profile?.tenant_id || undefined,
    avatarUrl: profile?.avatar_url || undefined,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const authGeneration = useRef(0);
  const selectedWorkspace = useRef<{id:string;centre?:string;role:UserRole}|null>(null);
  const activeIdentity = useRef<string|null>(null);

  const loadUser = async (supaSession: Session | null) => {
    const generation = ++authGeneration.current;
    const identityChanged=activeIdentity.current !== (supaSession?.user.id || null);
    if (identityChanged) {
      selectedWorkspace.current = null;
      activeIdentity.current = supaSession?.user.id || null;
      setUser(null);
    }
    if (!supaSession?.user) {
      setUser(null);
      try { clearCourseworkResumeHints(); } catch { /* Storage may be disabled. */ }
      void setLearningAccount(null).catch(() => {});
      setSession(null);
      setLoading(false);
      return;
    }
    setSession(supaSession);
    if(INSTITUTIONAL_AUTH_ENABLED){setUser(null);setLoading(true);}
    if(!navigator.onLine){
      // Keep an already-loaded identity in memory, but never reconstruct roles from disk.
      // Cold offline startup uses the separate saved-content reader.
      if(identityChanged||INSTITUTIONAL_AUTH_ENABLED)await setLearningAccount(null).catch(()=>{});
      if(generation===authGeneration.current)setLoading(false);
      return;
    }
    try {
      const authUser = await fetchAuthUser(supaSession.user);
      if (generation !== authGeneration.current) return;
      await setLearningAccount(authUser.tenantId ? { id: authUser.id, tenantId: authUser.tenantId } : null).catch(() => {});
      if (generation !== authGeneration.current) return;
      const choice=selectedWorkspace.current;
      if(choice?.id===authUser.id && choice.centre===authUser.tenantId && authUser.roles.includes(choice.role)){
        setUser({...authUser,role:choice.role});
      }else{
        selectedWorkspace.current=null;
        setUser(authUser);
      }
    } catch {
      if (generation !== authGeneration.current) return;
      setUser(null);
      if(INSTITUTIONAL_AUTH_ENABLED)await setLearningAccount(null).catch(()=>{});
    }
    if(generation===authGeneration.current)setLoading(false);
  };

  useEffect(() => {
    let active = true;
    // Defer database work until the auth callback releases its session lock.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setTimeout(() => { if (active) void loadUser(newSession); }, 0);
      }
    );

    // Then get initial session
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      if (active) void loadUser(s);
    }).catch(()=>{setUser(null);setSession(null);setLoading(false);});

    return () => { active = false; authGeneration.current++; subscription.unsubscribe(); };
  }, []);

  const setRole = (role: UserRole) => {
    if(!user?.roles.includes(role))return;
    selectedWorkspace.current={id:user.id,centre:user.tenantId,role};
    setUser(previous=>previous?.id===user.id&&previous.roles.includes(role)?{...previous,role}:previous);
  };

  const logout = async () => {
    selectedWorkspace.current=null;
    authGeneration.current++;
    try { clearCourseworkResumeHints(); } catch { /* Storage may be disabled. */ }
    await setLearningAccount(null).catch(() => {});
    await disableNativePush();
    const {error} = await supabase.auth.signOut();
    if (error) throw error;
    setUser(null);
    setSession(null);
  };

  const refreshProfile = async () => {
    const generation = ++authGeneration.current;
    if (!session?.user) { setUser(null); return; }
    if(INSTITUTIONAL_AUTH_ENABLED)setUser(null);
    try {
      const authUser = await fetchAuthUser(session.user);
      if (generation !== authGeneration.current) return;
      await setLearningAccount(authUser.tenantId ? { id: authUser.id, tenantId: authUser.tenantId } : null).catch(() => {});
      if (generation !== authGeneration.current) return;
      const choice=selectedWorkspace.current;
      if(choice?.id===authUser.id && choice.centre===authUser.tenantId && authUser.roles.includes(choice.role)){
        setUser({...authUser,role:choice.role});
      }else{
        selectedWorkspace.current=null;
        setUser(authUser);
      }
    } catch {
      // A revoked or unreadable membership must not preserve a privileged stale UI session.
      if (generation === authGeneration.current) setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, setRole, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
