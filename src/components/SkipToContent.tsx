import type { MouseEvent } from 'react';

/** Each route owns its main landmark; the app frame is only a focus fallback. */
export default function SkipToContent() {
  const skip = (event: MouseEvent<HTMLAnchorElement>) => {
    const frame = document.getElementById('app-content');
    const content = frame?.querySelector<HTMLElement>('main, [role="main"]') || frame;
    if (!content) return;
    event.preventDefault();
    if (!content.hasAttribute('tabindex')) content.tabIndex = -1;
    content.focus({ preventScroll: true });
    content.scrollIntoView({ block: 'start', behavior: 'instant' });
  };

  return <a href="#app-content" onClick={skip} className="skip-to-content">Skip to content</a>;
}
