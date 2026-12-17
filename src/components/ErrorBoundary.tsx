import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { isPageFileLoadError, nextPageReloadRecord, reloadWhenSiteAnswers } from '@/lib/appLoadRecovery';

const PAGE_RELOAD_KEY = 'unipathway:page-load-retry';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  reopening: boolean;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null, reopening: false };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, reopening: false };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);
    // An embedded tool with its own recovery UI must not reload the entire page.
    if (this.props.fallback != null) return;
    // A page file that failed to download while online (site waking up or a new
    // release) reopens by itself once the site answers, a limited number of times.
    if (!navigator.onLine || !isPageFileLoadError(error.message)) return;
    const record = nextPageReloadRecord(sessionStorage.getItem(PAGE_RELOAD_KEY), window.location.pathname);
    if (!record) return;
    this.setState({ reopening: true });
    void reloadWhenSiteAnswers(() => sessionStorage.setItem(PAGE_RELOAD_KEY, record)).then(ok => {
      if (!ok) this.setState({ reopening: false });
    });
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, reopening: false });
  };

  render() {
    if (this.state.hasError) {
      if (this.state.reopening) {
        return (
          <main tabIndex={-1} className="min-h-dvh grid place-items-center bg-background px-4 text-center text-foreground">
            <div role="status" aria-live="polite">
              <img src="/brand/unipathway-mark.svg" alt="" width={56} height={56} className="mx-auto mb-4" />
              <p className="text-lg font-bold">UniPathway</p>
              <p className="mt-1 text-sm text-muted-foreground">Opening…</p>
            </div>
          </main>
        );
      }
      if (this.props.fallback) return this.props.fallback;

      return (
        <main tabIndex={-1} className="min-h-dvh flex items-center justify-center bg-background px-4">
          <div className="text-center max-w-md">
            <div className="w-16 h-16 rounded-2xl bg-destructive/10 flex items-center justify-center mx-auto mb-6">
              <AlertTriangle className="w-8 h-8 text-destructive" />
            </div>
            <h1 className="text-xl font-bold text-foreground mb-2">Something went wrong</h1>
            <p className="text-sm text-muted-foreground mb-6">
              An unexpected error occurred. Please try refreshing the page.
            </p>
            <div className="flex gap-3 justify-center">
              <Button variant="outline" onClick={this.handleReset}>
                Try Again
              </Button>
              <Button onClick={() => window.location.reload()}>
                <RefreshCw className="w-4 h-4 mr-2" /> Refresh Page
              </Button>
            </div>
            {import.meta.env.DEV && this.state.error && (
              <pre className="mt-6 text-left text-xs bg-secondary p-4 rounded-lg overflow-auto max-h-40 text-destructive">
                {this.state.error.message}
              </pre>
            )}
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
