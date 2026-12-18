import { useState, useEffect, useId } from 'react';
import { Bell, FileText, CreditCard, Settings, MessageSquare, X } from 'lucide-react';
import {useWorkspaceNotifications} from '@/hooks/useWorkspaceNotifications';

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Link } from 'react-router-dom';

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
  const {notifications,unreadCount,loading,error,markRead}=useWorkspaceNotifications(10);
  const [open,setOpen]=useState(false);
  const titleId=useId(),descriptionId=useId();
  useEffect(()=>{if(loading)setOpen(false)},[loading]);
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
