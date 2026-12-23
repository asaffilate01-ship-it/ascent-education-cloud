export function internalTaskPath(path:string|null) {
  if(!path || !/^\/(?!\/)/.test(path) || /[\\\s]/.test(path)) return null;
  try {
    const u=new URL(path,location.origin);
    if(u.origin===location.origin && !u.pathname.startsWith('//')) return u.pathname+u.search+u.hash;
  } catch {return null;}
  return null;
}
