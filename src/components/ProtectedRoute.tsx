import { useAuth } from '@/contexts/AuthContext';
import { Navigate } from 'react-router-dom';

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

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

  return <>{children}</>;
}
