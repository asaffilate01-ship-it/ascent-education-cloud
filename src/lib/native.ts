import schoolRoutes from '@/data/school-pathways.json';
import { Capacitor } from '@capacitor/core';
export const isNativeApp = () => Capacitor.isNativePlatform();
export const nativePlatform = () => Capacitor.getPlatform();
export const APP_DEEP_LINK_SCHEME = 'unipathway://';
export const NATIVE_AUTH_CALLBACK = 'unipathway://auth/callback';
export function nativeAuthCode(raw: string): { code: string; recovery: boolean } | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'unipathway:' || url.hostname !== 'auth' || url.pathname !== '/callback' || url.username || url.password || url.port || url.hash || url.searchParams.has('error') || url.searchParams.getAll('code').length !== 1) return null;
    const code = url.searchParams.get('code');
    if (!code || code.length > 2048) return null;
    return { code, recovery: url.searchParams.get('flow') === 'recovery' };
  } catch { return null; }
}

// Public destinations only. No auth state, redirect parameters or arbitrary routes.
export function nativeLearningPath(raw:string):string|null{
 if(raw==='unipathway://learn/january'||raw==='unipathway://learn/january/tutor')return raw.slice('unipathway://learn'.length);
 const match=/^unipathway:\/\/learn(\/(?:prospectus|tuition\/[a-z0-9-]+|teach-with-us(?:\/apply)?|fees|free-trial|jhelum\/open-day|(?:jhelum|online)(?:\/(?:tuition|ielts|acca|technology))?))(?:\?channel=(google|facebook|instagram|youtube|flyer|whatsapp|tiktok))?$/.exec(raw);
 if (match?.[1].startsWith('/tuition/') && match[1] !== '/tuition/plan' &&
     !schoolRoutes.some(route => match[1] === '/tuition/' + route.slug)) return null;
 return match&&match[0]===raw ? match[1]+(match[2]?'?channel='+match[2]:''):null;
}
