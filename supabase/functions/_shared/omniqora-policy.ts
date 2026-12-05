/** Model gateway authorization is based on stored centre membership, not request metadata. */
export function hasGatewayRole(rows:unknown,tenant:string,allowed:readonly string[]):boolean{
 if(!tenant||!Array.isArray(rows)||!allowed.length)return false;
 return rows.some(r=>r&&typeof r.role==='string'&&allowed.includes(r.role)&&
  (r.role==='superadmin'?r.tenant_id===null:r.tenant_id===tenant));
}
export function boundedModelOptions(input:Record<string,unknown>){
 const tokens=input.max_tokens===undefined?2048:input.max_tokens;
 const temperature=input.temperature===undefined?0.1:input.temperature;
 if(typeof tokens!=='number'||!Number.isSafeInteger(tokens)||tokens<1||
    typeof temperature!=='number'||!Number.isFinite(temperature)||temperature<0||temperature>2)throw Error('Invalid model options');
 return {maxOutputTokens:Math.min(tokens,5500),temperature};
}
