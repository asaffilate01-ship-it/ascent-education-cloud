import { useState, useEffect, useId, useRef } from 'react';
import { Bell, FileText, CreditCard, Settings, MessageSquare, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Link } from 'react-router-dom';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  severity: string;
  read: boolean;
  created_at: string;
}

const ICON_MAP: Record<string, React.ElementType> = {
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
  return `${Math.floor(hours / 24)}d ago`;
}

export default function NotificationBell() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const generation = useRef(0);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const token = ++generation.current;
    setNotifications([]); setOpen(false); setError(''); setLoading(true);
    if (!user?.id) return;
    const current = () => generation.current === token;

    const fetchNotifs = async () => {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(10);
      if (!current()) return;
      setLoading(false);
      if (error) { setError('Notifications could not be loaded. Open the notification centre to retry.'); return; }
      setError(''); setNotifications((data || []) as Notification[]);
    };

    void fetchNotifs().catch(() => { if (current()) { setLoading(false); setError('Notifications could not be loaded.'); } });

    const channel = supabase
      .channel('bell-notifications')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${user.id}`,
      }, (payload) => {
        if (!current() || payload.new.user_id !== user.id) return;
        setNotifications((prev) => [payload.new as Notification, ...prev.filter(n => n.id !== payload.new.id)].slice(0, 10));
      })
      .subscribe();

    return () => { generation.current++; supabase.removeChannel(channel); };
  }, [user?.id, user?.tenantId]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markRead = async (id: string) => {
    if (!user?.id) return;
    const token = generation.current;
    try {
      const { data, error } = await supabase.from('notifications').update({ read: true }).eq('id', id).eq('user_id', user.id).select('id').single();
      if (generation.current !== token) return;
      if (error || data?.id !== id) throw Error('Unconfirmed update');
      setError('');
    } catch { if (generation.current === token) setError('Read status could not be confirmed. Please retry.'); return; }
    setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, read: true } : n));
  };

  const severityBg = (s: string) => {
    if (s === 'urgent' || s === 'warning') return 'bg-warning/10';
    if (s === 'success') return 'bg-success/10';
    return 'bg-primary/10';
  };

  const severityText = (s: string) => {
    if (s === 'urgent' || s === 'warning') return 'text-warning';
    if (s === 'success') return 'text-success';
    return 'text-primary';
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center p-[8px] rounded-lg hover:bg-secondary transition-default relative focus-ring"
          aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
        >
          <Bell className="size-[18px] text-muted-foreground" aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="absolute top-0.5 right-0.5 min-w-4 min-h-4 px-1 bg-destructive text-destructive-foreground text-xs font-bold rounded-full flex items-center justify-center" aria-hidden="true">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        collisionPadding={16}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="w-[22rem] max-w-[calc(100vw_-_32px)] max-h-[min(32rem,calc(100dvh_-_2rem),var(--radix-popover-content-available-height))] overflow-y-auto rounded-xl p-0 shadow-lg [overflow-wrap:anywhere] motion-reduce:animate-none"
      >
        <div className="flex items-start justify-between gap-[8px] px-[16px] py-[12px] border-b border-border">
          <div className="min-w-0 py-1">
            <h2 id={titleId} className="text-base font-semibold">Recent notifications</h2>
            {unreadCount > 0 && <p className="mt-1 text-xs text-muted-foreground">{unreadCount} unread</p>}
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="min-h-[44px] min-w-[44px] shrink-0 flex items-center justify-center rounded-lg hover:bg-accent/50 focus-ring"
            aria-label="Close notifications"
          >
            <X className="size-[18px]" aria-hidden="true" />
          </button>
        </div>
        <p id={descriptionId} className="sr-only">Your latest notifications. Select an unread notification to mark it as read.</p>

        {error && <p role="alert" className="p-4 text-sm text-destructive">{error}</p>}
        {loading ? <p role="status" className="p-4 text-sm">Loading notifications…</p> : notifications.length === 0 && !error ? (
          <p className="p-6 text-center text-sm text-muted-foreground">No notifications</p>
        ) : (
          <div>
            {notifications.slice(0, 5).map((n) => {
              const Icon = ICON_MAP[n.type] || Bell;
              return (
                <button type="button"
                  key={n.id}
                  onClick={() => { if (!n.read) markRead(n.id); }}
                  aria-label={`${n.read ? 'Read notification' : 'Mark as read'}: ${n.title}`}
                  aria-describedby={`${descriptionId}-${n.id}`}
                  className={`flex min-h-11 w-full text-left items-start gap-3 px-4 py-3 hover:bg-accent/50 transition-default cursor-pointer border-b border-border/50 last:border-0 focus-ring ${
                    !n.read ? 'bg-primary/[0.03]' : ''
                  }`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${severityBg(n.severity)}`}>
                    <Icon className={`w-3.5 h-3.5 ${severityText(n.severity)}`} aria-hidden="true" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm leading-relaxed ${!n.read ? 'font-semibold' : 'font-medium'}`}>{n.title}</p>
                    <p id={`${descriptionId}-${n.id}`} className="text-sm leading-relaxed text-muted-foreground mt-1">{n.message}</p>
                    <p className="text-xs leading-relaxed text-muted-foreground mt-2">{!n.read && 'Unread · '}{timeAgo(n.created_at)}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <Link
          to="/notifications"
          onClick={() => setOpen(false)}
          className="min-h-11 flex items-center justify-center px-4 py-3 text-center text-sm font-medium text-primary border-t border-border hover:bg-accent/50 transition-default focus-ring"
        >
          View all notifications
        </Link>
      </PopoverContent>
    </Popover>
  );
}
