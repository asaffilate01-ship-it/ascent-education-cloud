import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type FormEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Check = 'checking' | 'setup' | 'challenge' | 'error' | 'verified';

// RoleGuard verifies membership. The recruitment RPCs independently enforce
// institutional approval, live session assurance and centre isolation.
export default function RecruitmentVerification({
  children,
  admissions = false,
  mail = false,
}: {
  children: ReactNode;
  admissions?: boolean;
  mail?: boolean;
}) {
  const { session, user } = useAuth();
  const [check, setCheck] = useState<Check>('checking');
  const [verified, setVerified] = useState<typeof session>(null);
  const [factors, setFactors] = useState<string[]>([]);
  const [factor, choose] = useState('');
  const [attempt, recheck] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState('');
  const [code, setCode] = useState('');
  const lock = useRef(false);
  const id = user?.id;
  useEffect(() => {
    let active = true;
    setCheck('checking');
    setVerified(null);
    setCode('');
    fail('');
    async function inspect() {
      if (!session || !id || session.user.id !== id) throw Error();
      const level = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (!active) return;
      if (level.error || !level.data?.currentLevel) throw Error();
      if (level.data.currentLevel === 'aal2') {
        setVerified(session);
        setCheck('verified');
        return;
      }
      const list = await supabase.auth.mfa.listFactors();
      if (!active) return;
      if (list.error || !list.data) throw Error();
      const ids = list.data.totp
        .filter((f) => f.status === 'verified')
        .map((f) => f.id);
      setFactors(ids);
      choose(ids[0] ?? '');
      setCheck(ids.length ? 'challenge' : 'setup');
    }
    void inspect().catch(() => {
      if (active) setCheck('error');
    });
    return () => {
      active = false;
    };
  }, [id, session, attempt]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (
      lock.current ||
      check !== 'challenge' ||
      !factors.includes(factor) ||
      !/^\d{6}$/.test(code)
    )
      return;
    lock.current = true;
    setBusy(true);
    fail('');
    try {
      const result = await supabase.auth.mfa.challengeAndVerify({
        factorId: factor,
        code,
      });
      if (result.error || !result.data) throw Error();
      recheck((v) => v + 1);
    } catch {
      fail('Verification failed. Try a new code from your authenticator.');
    } finally {
      lock.current = false;
      setBusy(false);
      setCode('');
    }
  }
  if (
    check === 'verified' &&
    session &&
    verified === session &&
    session.user.id === id
  )
    return <>{children}</>;
  const Container = admissions || mail ? 'section' : 'main';
  return (
    <Container className="mx-auto max-w-md space-y-5 px-5 py-12">
      {mail ? <h2 className="text-lg font-bold">Verify email access</h2> : admissions ? (
        <h3 className="text-lg font-bold">Verify admissions access</h3>
      ) : (
        <h1 className="text-2xl font-bold">Verify recruitment access</h1>
      )}
      {check === 'challenge' ? (
        <form onSubmit={submit} className="space-y-4">
          <p>
            Enter your authenticator code to open{' '}
            {mail ? "your UniPathway email" : admissions
              ? 'protected admissions records'
              : 'private recruitment records'}
            .
          </p>
          {factors.length > 1 && (
            <label className="block">
              Authenticator
              <select
                className="block w-full rounded-md border bg-background p-3"
                value={factor}
                disabled={busy}
                onChange={(e) => {
                  choose(e.target.value);
                  setCode('');
                }}
              >
                {factors.map((f, i) => (
                  <option key={f} value={f}>
                    Authenticator {i + 1}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="block">
            Six-digit code
            <Input
              className="mt-2"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              disabled={busy}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <Button type="submit" disabled={busy || code.length !== 6}>
            {busy ? 'Verifying…' : 'Verify and continue'}
          </Button>
        </form>
      ) : check === 'setup' ? (
        <>
          <p>
            Set up two-factor authentication under Security, then return to this
            page.
          </p>
          <Button asChild>
            <Link to="/settings">Open settings</Link>
          </Button>
        </>
      ) : check === 'error' ? (
        <>
          <p role="alert">
            Unable to confirm your session. Check your connection or sign in
            again.
          </p>
          <Button onClick={() => recheck((n) => n + 1)}>Try again</Button>
        </>
      ) : (
        <p role="status">Checking your session…</p>
      )}
      {!admissions && !mail && (
        <Link to="/office" className="block underline">
          Back to office
        </Link>
      )}
    </Container>
  );
}
