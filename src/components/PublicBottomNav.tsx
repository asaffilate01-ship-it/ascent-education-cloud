import { Link, useLocation } from 'react-router-dom';
import {useMobileBarHeight} from '@/hooks/useMobileBarHeight';
import { teachingApplication } from '@/lib/teachingApplication';
import { BriefcaseBusiness, GraduationCap, BookOpen, Globe2, Home, LogIn, Send } from 'lucide-react';
import { isMobileTabActive } from '@/lib/mobileTabRoutes';

const items = [
  { label: 'Home', to: '/', icon: Home },
  { label: 'Courses', to: '/study', icon: BookOpen },
  { label: 'Apply', to: '/apply', icon: Send },
  { label: 'Abroad', to: '/international-study', icon: Globe2 },
  { label: 'Sign in', to: '/login', icon: LogIn },
];

/** Public task navigation, with the same readable targets on phones and tablets. */
export default function PublicBottomNav() {
  const { pathname, search } = useLocation();
  const teaching = /^\/teach-with-us(?:\/apply)?\/?$/.test(pathname);
  const studying = /^\/study-with-us\/?$/.test(pathname);
  const tabs = studying ? items.map(item=>item.to==='/apply'
    ? {label:'Study',to:'#study-enquiry',icon:GraduationCap}
    : item) : teaching ? items.map(item=>item.to==='/apply'
    ? {label:'Teach',to:teachingApplication(new URLSearchParams(search)),icon:BriefcaseBusiness}
    : item) : items;
  const bar=useMobileBarHeight(true);
  return (
    <nav ref={bar} aria-label="Quick navigation" className="mobile-tab-bar fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background/95 backdrop-blur-xl lg:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <ul className="mobile-tab-items mx-auto min-h-[64px] max-w-2xl items-stretch gap-[4px] pl-[max(8px,env(safe-area-inset-left))] pr-[max(8px,env(safe-area-inset-right))] py-[4px]">
        {tabs.map(({ label, to, icon: Icon }) => {
          const active = studying ? to==='#study-enquiry' : teaching ? to.startsWith('/teach-with-us/') : isMobileTabActive(to, pathname);
          return (
            <li key={to} className="flex min-w-0 justify-center">
              <Link to={to} onClick={to==='#study-enquiry' ? e=>{e.preventDefault();document.getElementById('study-enquiry')?.focus();} : undefined} aria-current={active ? 'page' : undefined} className={`flex min-h-[44px] min-w-0 w-full flex-col items-center justify-center gap-[4px] rounded-xl px-[4px] py-[6px] text-center text-xs font-semibold leading-snug transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transform-none ${active ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-accent hover:text-foreground'}`}>
                <Icon aria-hidden="true" className="size-[20px] shrink-0" /><span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
