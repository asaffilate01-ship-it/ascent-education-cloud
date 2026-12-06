import type {UserRole} from '@/types/platform';
import {activeRoleVerified} from '@/lib/roleMembership';
type Principal={id?:string;tenantId?:string|null;role:UserRole;roles:readonly UserRole[]}|null|undefined;
export function verifiedQueueScope(user:Principal,allowed:readonly string[]):boolean{
 return !!user?.id&&!!user.tenantId&&activeRoleVerified(user)&&allowed.includes(user.role);
}
/** Treat a mixed-scope or malformed response as unavailable, never a partial queue. */
export function verifyQueueRows<T extends {id:string;tenant_id:string}>(rows:unknown,tenant:string,extra:(row:T)=>boolean=()=>true):T[]{
 if(!Array.isArray(rows)||new Set(rows.map(r=>r?.id)).size!==rows.length||rows.some(r=>!r||typeof r.id!=='string'||!r.id||r.tenant_id!==tenant||!extra(r)))throw Error('Queue records could not be verified');
 return rows as T[];
}
