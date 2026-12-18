import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import DashboardLayout from '@/components/layout/DashboardLayout';
import {
  Bell,
  MessageSquare,
  CreditCard,
  FileText,
  Settings,
  CheckCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { useWorkspaceNotifications } from '@/hooks/useWorkspaceNotifications';

import { DashboardSkeleton } from '@/components/ui/Skeletons';

type NotificationType =
  'unread' | 'message' | 'all' | 'urgent' | 'academic' | 'finance' | 'system';

const ICON_MAP: Record<string, typeof Bell> = {
  academic: FileText,
  finance: CreditCard,
  system: Settings,
  message: MessageSquare,
};

function timeAgo(date: string): string {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default function NotificationCentre() {
  const { user } = useAuth();
  const role = user && user.roles?.includes(user.role) ? user.role : null;
  const [filter, setFilter] = useState<NotificationType>('all');
  const [limit, setLimit] = useState(100);
  const {
    notifications,
    total,
    loading,
    error,
    markRead,
    markIdsRead,
    unreadCount,
    saving,
    reload,
  } = useWorkspaceNotifications(limit);
  const filtered =
    filter === 'all'
      ? notifications
      : filter === 'unread'
        ? notifications.filter((n) => !n.read)
        : filter === 'urgent'
          ? notifications.filter(
              (n) => n.severity === 'warning' || n.severity === 'urgent',
            )
          : notifications.filter((n) => n.type === filter);

  const listed = filtered.filter((n) => !n.read).map((n) => n.id);
  const severityColor = (s: string) => {
    if (s === 'urgent' || s === 'warning') return 'text-warning';
    if (s === 'success') return 'text-success';
    return 'text-primary';
  };

  if (loading)
    return (
      <main tabIndex={-1}>
        <DashboardSkeleton />
      </main>
    );

  return (
    <DashboardLayout
      title="Notifications"
      subtitle={
        error
          ? 'Notification status may be incomplete'
          : `${unreadCount} unread notification${unreadCount !== 1 ? 's' : ''}`
      }
      actions={
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={saving} onClick={reload}>
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={saving || !listed.length}
            onClick={() => void markIdsRead(listed)}
          >
            <CheckCheck className="w-3.5 h-3.5 mr-1.5" />
            Mark listed as read
          </Button>
        </div>
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center gap-3 text-sm text-destructive"
        >
          {error}
          <Button variant="outline" onClick={reload}>
            Refresh notifications
          </Button>
        </div>
      )}
      <nav
        className="mb-4 flex flex-wrap gap-2"
        aria-label="Notification destinations"
      >
        <Button variant="outline" asChild>
          <Link to="/communications">Communications</Link>
        </Button>
        {(role === 'admissions_admin' || role === 'centre_director') && (
          <Button asChild>
            <Link
              to={
                role === 'centre_director'
                  ? '/director/admissions'
                  : '/admissions/applications'
              }
            >
              Review enquiries
            </Link>
          </Button>
        )}
        {(role === 'hr_officer' || role === 'centre_director') && (
          <Button asChild>
            <Link to="/office/recruitment">Review tutor applications</Link>
          </Button>
        )}
      </nav>
      {/* Filter tabs */}
      <div className="flex flex-wrap items-center gap-1 mb-4">
        {(
          [
            { key: 'all', label: 'All' },
            { key: 'unread', label: 'Unread' },
            { key: 'message', label: 'Messages' },
            { key: 'urgent', label: 'Urgent' },
            { key: 'academic', label: 'Academic' },
            { key: 'finance', label: 'Finance' },
            { key: 'system', label: 'System' },
          ] as { key: NotificationType; label: string }[]
        ).map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            aria-pressed={filter === tab.key}
            className={`min-h-11 px-4 py-2 rounded-lg text-xs font-medium transition-default whitespace-nowrap ${
              filter === tab.key
                ? 'bg-primary text-primary-foreground'
                : 'bg-secondary text-muted-foreground hover:bg-accent'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Notifications List */}
      <div className="space-y-2">
        {filtered.map((n) => {
          const Icon = ICON_MAP[n.type] || Bell;
          return (
            <button
              type="button"
              key={n.id}
              disabled={saving}
              className={`surface-card w-full text-left p-4 flex items-start gap-3 transition-default hover:shadow-lg cursor-pointer ${
                !n.read ? 'border-l-3 border-l-primary bg-primary/[0.02]' : ''
              }`}
              onClick={() => !n.read && markRead(n.id)}
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  n.severity === 'urgent' || n.severity === 'warning'
                    ? 'bg-warning/10'
                    : n.severity === 'success'
                      ? 'bg-success/10'
                      : 'bg-primary/10'
                }`}
              >
                <Icon className={`w-4 h-4 ${severityColor(n.severity)}`} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p
                    className={`text-sm ${!n.read ? 'font-semibold' : 'font-medium'}`}
                  >
                    {n.title}
                  </p>
                  {!n.read && (
                    <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                  )}
                </div>
                <p className="text-sm leading-relaxed text-muted-foreground mt-1">
                  {n.message}
                </p>
                <p className="text-xs text-muted-foreground mt-1.5">
                  {timeAgo(n.created_at)}
                </p>
              </div>
            </button>
          );
        })}
        {filtered.length === 0 && !error && (
          <div className="surface-card p-12 text-center text-muted-foreground text-sm">
            {total > notifications.length
              ? 'No matches in the loaded notifications.'
              : 'No notifications in this view.'}
          </div>
        )}
      </div>
      {total > notifications.length && (
        <Button
          variant="outline"
          className="mt-4"
          onClick={() => setLimit((n) => n + 100)}
        >
          Load more ({notifications.length} of {total})
        </Button>
      )}
    </DashboardLayout>
  );
}
