/** Shared pure checks for managed AWS launch. No provider credentials or network calls. */
export const managedLabStatuses=['provisioning','ready','active','paused'] as const;
export const validLabId=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v);
export function awsStreamingUserId(id:string){if(!validLabId(id))throw Error('Invalid learner identity');return id.replaceAll('-','').toLowerCase();}
export function approvedStreamOrigin(raw:unknown):string{
 if(typeof raw!=='string')throw Error('Stream origin required');
 const u=new URL(raw);
 if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash||u.port)throw Error('Invalid stream origin');
 return u.origin;
}
export function safeStreamLink(value:unknown,origin?:string):string{
 if(typeof value!=='string'||value.length>8192)throw Error('Invalid streaming link');
 const u=new URL(value);
 if(u.protocol!=='https:'||u.username||u.password||u.hash||u.port||origin&&u.origin!==origin)throw Error('Invalid streaming link');
 return u.toString();
}
export function fleetFitsSession(fleet:unknown,name:string,sessionMinutes:number,expiry:string,now=Date.now()):boolean{
 if(!fleet||typeof fleet!=='object'||!Number.isSafeInteger(sessionMinutes)||sessionMinutes<1||!Number.isFinite(now))return false;
 const f=fleet as Record<string,unknown>,duration=f.MaxUserDurationInSeconds,idle=f.IdleDisconnectTimeoutInSeconds,disconnect=f.DisconnectTimeoutInSeconds;
 const left=(Date.parse(expiry)-now)/1000;
 return f.Name===name&&f.State==='RUNNING'&&typeof duration==='number'&&Number.isSafeInteger(duration)&&duration>=600&&duration<=sessionMinutes*60&&
 typeof idle==='number'&&Number.isSafeInteger(idle)&&idle>=60&&idle<=900&&typeof disconnect==='number'&&Number.isSafeInteger(disconnect)&&disconnect>=60&&disconnect<=300&&
 Number.isFinite(left)&&left>=duration+disconnect+60;
}
export function streamReceipt(url:unknown,expires:unknown,origin:string,now=Date.now()){
 const link=safeStreamLink(url,origin);
 const time=expires instanceof Date?expires.getTime():NaN;
 const seconds=Math.min(60,Math.floor((time-now)/1000));
 if(!Number.isFinite(seconds)||seconds<1||time>now+65000)throw Error('Invalid provider expiry');
 return {url:link,validitySeconds:seconds};
}
export function validLabLaunchResponse(value:unknown,expectedSession?:string){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Unconfirmed launch receipt');
 const v=value as Record<string,unknown>;
 if(v.status!=='launch_url_issued'||!validLabId(v.sessionId)||expectedSession&&v.sessionId!==expectedSession||typeof v.validitySeconds!=='number'||!Number.isSafeInteger(v.validitySeconds)||v.validitySeconds<1||v.validitySeconds>60)throw Error('Unconfirmed launch receipt');
 return {url:safeStreamLink(v.url),sessionId:v.sessionId,status:'launch_url_issued',validitySeconds:v.validitySeconds};
}
