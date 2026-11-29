import { isNativeApp, NATIVE_AUTH_CALLBACK } from '@/lib/native';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Mail, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import unipathwayLogo from '@/assets/unipathway-logo.png';
import {INSTITUTIONAL_AUTH_ENABLED,institutionalEmail} from '@/lib/institutionalAuth';
import {demoAccountActionsBlocked} from '@/lib/demoAccess';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    if(demoAccountActionsBlocked(email,window.location.hostname)){toast.error('The demonstration credentials are managed by the demo administrator.');return;}
    const address=INSTITUTIONAL_AUTH_ENABLED?institutionalEmail(email):email.trim();
    if(!address){toast.error('Use your assigned @unipathway.pk email address.');return;}

    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(address, {
      redirectTo: isNativeApp() ? `${NATIVE_AUTH_CALLBACK}?flow=recovery` : `${window.location.origin}/reset-password`,
    });
    setLoading(false);

    if (error) {
      toast.error('The recovery request could not be completed. Please retry or contact your administrator.');
      return;
    }
    setSent(true);
  };

  if(demoAccountActionsBlocked(null,window.location.hostname))return <main tabIndex={-1} className="min-h-dvh grid place-items-center p-5"><section className="max-w-md space-y-4 rounded-xl border bg-card p-5"><h1 className="text-xl font-bold">Demo password recovery is unavailable</h1><p>Contact the authorised demo administrator for access.</p><Button asChild><Link to="/login">Return to sign-in</Link></Button></section></main>;
  return (
    <main tabIndex={-1} className="min-h-dvh bg-background flex items-center justify-center p-8">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-2 mb-8">
          <img src={unipathwayLogo} alt="UniPathway" className="h-10 w-auto" />
        </div>

        {!sent ? (
          <>
            <h2 className="text-2xl font-bold mb-1">Reset your password</h2>
            <p className="text-muted-foreground text-sm mb-6">Enter your email and we'll send you a reset link</p>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-label mb-1.5 block">Email Address</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={INSTITUTIONAL_AUTH_ENABLED?'your.name@unipathway.pk':'you@example.com'} className="w-full bg-secondary text-sm px-4 py-3 rounded-lg outline-none focus:ring-2 focus:ring-primary/20" />
              </div>
              <Button type="submit" className="w-full py-3" disabled={loading}>
                {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Send Reset Link
              </Button>
            </form>
          </>
        ) : (
          <div className="text-center">
            <div className="w-16 h-16 rounded-full bg-success/10 flex items-center justify-center mx-auto mb-4">
              <Mail className="w-8 h-8 text-success" />
            </div>
            <h2 className="text-2xl font-bold mb-2">Check your email</h2>
            <p className="text-muted-foreground text-sm mb-6">We've sent a password reset link to <span className="font-medium text-foreground">{email}</span></p>
            <Button variant="outline" onClick={() => setSent(false)}>Try another email</Button>
          </div>
        )}

        <p className="text-center text-xs text-muted-foreground mt-6">
          <Link to="/login" className="hover:underline flex items-center justify-center gap-1"><ArrowLeft className="w-3 h-3" /> Back to Sign In</Link>
        </p>
      </div>
    </main>
  );
}
