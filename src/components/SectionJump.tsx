import { useEffect, useRef, useState } from 'react';
import { ListTree } from 'lucide-react';

function sections(root: HTMLElement) {
  return Array.from(root.querySelectorAll('h2')).filter(node =>
    node.innerText.trim() && node.getClientRects().length &&
    !node.closest('nav, aside, dialog, [role="dialog"], [hidden], [inert], [aria-hidden="true"], .sr-only') &&
    getComputedStyle(node).visibility === 'visible'
  );
}

export function SectionJump() {
  const marker = useRef<HTMLDivElement>(null);
  const [labels, setLabels] = useState<string[]>([]);
  useEffect(() => {
    const anchor = marker.current;
    const root = anchor?.parentElement;
    if (!anchor || !root) return;
    let frame = 0;
    const refresh = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = sections(root).map(node => node.innerText.trim());
        setLabels(old => old.length === next.length && old.every((s,i) => next[i] === s) ? old : next);
      });
    };
    const observer = new MutationObserver(records => {
      if (records.some(record => {
        if (anchor.contains(record.target)) return false;
        if (record.target.parentElement?.closest('h2')) return true;
        if (record.target instanceof Element && record.target.matches('h2')) return true;
        if (record.type === 'attributes') return (record.target as Element).querySelector('h2');
        return [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)]
          .some(node => node instanceof Element && (node.matches('h2') || node.querySelector('h2')));
      })) refresh();
    });
    observer.observe(root, { subtree:true, childList:true, characterData:true, attributes:true,
      attributeFilter:['hidden','open','aria-hidden','inert'] });
    window.addEventListener('resize',refresh);
    refresh();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize',refresh);
      cancelAnimationFrame(frame);
    };
  }, []);

  return <div ref={marker} hidden={labels.length < 3}>
    {labels.length >= 3 && <label className="my-3 flex min-h-12 min-w-0 items-center gap-3 rounded-xl border border-border bg-card px-3 text-sm text-foreground shadow-sm">
      <ListTree aria-hidden="true" className="h-5 w-5 shrink-0 text-primary"/>
      <select aria-label="Jump to a section on this page" value=""
        className="min-h-11 w-full min-w-0 flex-1 rounded-lg bg-card px-1 font-medium text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        onChange={event => {
          const root = marker.current?.parentElement;
          if (!root || !event.target.value) return;
          const index = Number(event.target.value);
          const heading = sections(root)[index];
          if (!heading || heading.innerText.trim() !== labels[index]) return;
          if (!heading.hasAttribute('tabindex')) {
            heading.tabIndex = -1;
            heading.addEventListener('blur', () => heading.removeAttribute('tabindex'), {once:true});
          }
          heading.focus({preventScroll:true});
          heading.scrollIntoView({block:'center',behavior:'instant'});
        }}>
        <option value="">On this page ({labels.length})</option>
        {labels.map((label,i) => <option key={i} value={i}>{i+1}. {label}</option>)}
      </select>
    </label>}
  </div>;
}
