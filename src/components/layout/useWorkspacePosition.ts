import { useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

// Keep only the current workspace in memory. No labels, queries or account data in storage.
let menu: { scope: string; top: number; expanded: string[] } | undefined;
export function useMenuPosition(scope: string, drawer: boolean, compact: boolean, search: string, structure: string) {
  const ref = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    if (menu?.scope !== scope) menu = undefined;
    const nav = ref.current;
    if (!nav) return;
    if (search) { nav.scrollTop = 0; return; }
    const groups = Array.from(nav.querySelectorAll('details'));
    const active = nav.querySelector<HTMLElement>('a[aria-current="page"]');
    const restore = () => {
      if (!nav.clientHeight) return;
      if (menu && !compact) {
        const expanded = menu.expanded;
        groups.forEach(group => {
          group.open = group.contains(active) || expanded.includes(group.dataset.group || '');
        });
      }
      nav.scrollTop = menu?.top ?? 0;
      if (!active) return;
      const box = nav.getBoundingClientRect(), link = active.getBoundingClientRect();
      if (link.top < box.top || link.bottom > box.bottom)
        nav.scrollTop += link.top - box.top - (box.height - link.height) / 2;
    };
    restore();
    // A native modal dialog has no dimensions until showModal().
    const frame = requestAnimationFrame(restore);
    const save = () => {
      if (!nav.clientHeight) return;
      menu = { scope, top: nav.scrollTop, expanded: compact ? menu?.expanded ?? [] :
        groups.filter(group => group.open).map(group => group.dataset.group || '') };
    };
    nav.addEventListener('click', save, true);
    nav.addEventListener('scroll', save);
    return () => {
      cancelAnimationFrame(frame);
      nav.removeEventListener('scroll', save);
      nav.removeEventListener('click', save, true);
      save();
    };
  }, [scope, drawer, compact, search, pathname, structure]);
  return ref;
}

let scopeKey = '';
const offsets = new Map<string, number>();
export function useWorkspacePosition(scope: string, home: boolean) {
  const { key, hash, pathname } = useLocation();
  const action = useNavigationType();
  useLayoutEffect(() => {
    if (scopeKey !== scope) { offsets.clear(); scopeKey = scope; }
    if (!scope) return;
    const id = home ? 'home' : key;
    const top = !hash && (home || action === 'POP') ? offsets.get(id) : 0;
    let frame = 0;
    let tries = 0;
    const restore = () => {
      if (!top) return;
      window.scrollTo({ top, behavior: 'instant' });
      if (window.scrollY < top - 1 && ++tries < 45) frame = requestAnimationFrame(restore);
    };
    const stop = () => cancelAnimationFrame(frame);
    if (top) frame = requestAnimationFrame(restore);
    const events = ['pointerdown','wheel','keydown','touchstart'] as const;
    events.forEach(event => window.addEventListener(event, stop, { passive: true }));
    return () => {
      stop();
      events.forEach(event => window.removeEventListener(event, stop));
      offsets.delete(id);
      offsets.set(id, window.scrollY);
      if (offsets.size > 50) offsets.delete(offsets.keys().next().value!);
    };
  }, [scope, home, pathname, key, hash, action]);
}
