import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

type Notice = {
  id: string;
  title: string;
  message: string;
  type: string;
  severity: string;
  read: boolean;
  created_at: string;
};
const changed = 'uni:notifications-read';
export function useWorkspaceNotifications(limit: number) {
  const { user } = useAuth();
  const id = user?.id,
    centre = user?.tenantId ?? null;
  const scope = JSON.stringify([id, centre, user?.role]);
  const [state, set] = useState({
    scope,
    rows: [] as Notice[],
    count: 0,
    total: 0,
    loading: true,
    error: '',
  });
  const [revision, refresh] = useState(0);
  const generation = useRef(0);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const token = ++generation.current;
    const current = () => generation.current === token;
    setSaving(false);
    set({ scope, rows: [], count: 0, total: 0, error: '', loading: !!id });
    if (!id) return;
    let serial = 0;
    async function load() {
      if (!id) return;
      const request = ++serial;
      try {
        const query = supabase
          .from('notifications')
          .select('id,title,message,type,severity,read,created_at', {
            count: 'exact',
          })
          .eq('user_id', id);
        const { data, error, count } = await (
          centre ? query.eq('tenant_id', centre) : query.is('tenant_id', null)
        )
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .limit(limit);
        if (error || !data) throw Error();
        let unread = data.filter((row) => !row.read).length;
        if (count != null && count > data.length) {
          const pending = supabase
            .from('notifications')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', id)
            .eq('read', false);
          const result = await (centre
            ? pending.eq('tenant_id', centre)
            : pending.is('tenant_id', null));
          if (result.error || result.count === null) throw Error();
          unread = result.count;
        }
        if (current() && request === serial)
          set({
            scope,
            rows: data,
            count: unread,
            total: count ?? data.length,
            loading: false,
            error: '',
          });
      } catch {
        if (current() && request === serial)
          set((prev) => ({
            ...prev,
            loading: false,
            error:
              'Notifications could not be loaded. Open the notification centre to retry.',
          }));
      }
    }
    const onRead = (event: Event) => {
      const detail = (event as CustomEvent<{ scope: string; ids: string[] }>)
        .detail;
      if (detail?.scope !== scope) return;
      serial++;
      set((prev) => ({
        ...prev,
        error: '',
        loading: false,
        count: Math.max(0, prev.count - detail.ids.length),
        rows: prev.rows.map((row) =>
          detail.ids.includes(row.id) ? { ...row, read: true } : row,
        ),
      }));
    };
    const resume = () => {
      if (!document.hidden) void load();
    };
    void load();
    const channel = supabase
      .channel('notifications:' + scope + ':' + limit)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: 'user_id=eq.' + id,
        },
        resume,
      )
      .subscribe();
    const timer = setInterval(resume, 60000);
    window.addEventListener('focus', resume);
    window.addEventListener('online', resume);
    document.addEventListener('visibilitychange', resume);
    window.addEventListener(changed, onRead);
    return () => {
      generation.current++;
      clearInterval(timer);
      void supabase.removeChannel(channel);
      window.removeEventListener('focus', resume);
      window.removeEventListener('online', resume);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener(changed, onRead);
    };
  }, [scope, id, centre, limit, revision]);
  const markIdsRead = async (ids: string[]) => {
    if (!id || !ids.length || saving || state.scope !== scope) return;
    const token = generation.current;
    setSaving(true);
    try {
      for (let i = 0; i < ids.length; i += 50) {
        const batch = ids.slice(i, i + 50);
        const q = supabase
          .from('notifications')
          .update({ read: true })
          .eq('user_id', id);
        const scoped = centre
          ? q.eq('tenant_id', centre)
          : q.is('tenant_id', null);
        const result =
          batch.length === 1
            ? await scoped.eq('id', batch[0]).select('id').single()
            : await scoped.in('id', batch).select('id');
        if (token !== generation.current) return;
        const rows = Array.isArray(result.data) ? result.data : [result.data];
        if (
          result.error ||
          !batch.every((key) => rows.some((r) => r?.id === key))
        )
          throw Error();
        window.dispatchEvent(
          new CustomEvent(changed, { detail: { scope, ids: batch } }),
        );
      }
    } catch {
      if (token === generation.current)
        set((prev) => ({
          ...prev,
          error: 'Read status could not be confirmed. Please retry.',
        }));
    } finally {
      if (token === generation.current) setSaving(false);
    }
  };
  const active = scope === state.scope;
  return {
    notifications: active ? state.rows : [],
    unreadCount: active ? state.count : 0,
    total: active ? state.total : 0,
    loading: !active || state.loading,
    error: active ? state.error : '',
    saving,
    markIdsRead,
    markRead: (key: string) => markIdsRead([key]),
    reload: () => refresh((n) => n + 1),
  };
}
