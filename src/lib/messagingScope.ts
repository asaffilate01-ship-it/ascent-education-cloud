/** Fail closed if a response belongs to another conversation or attachment scope. */
export type ScopedInboxMessage={
 id:string;conversation_id:string;sender_name:string;content:string;created_at:string;
 sent_at:string;mine:boolean;read:boolean;attachment_path:string|null;attachment_name:string|null;
};
export function scopedInboxMessage(value:unknown,conversation:string,user:string,tenant:string):ScopedInboxMessage|null{
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const m=value as Record<string,unknown>;
 if(typeof m.id!=='string'||!m.id||m.conversation_id!==conversation||typeof m.sender_id!=='string'||!m.sender_id||
 typeof m.sender_name!=='string'||typeof m.content!=='string'||typeof m.created_at!=='string'||!Number.isFinite(Date.parse(m.created_at))||typeof m.read!=='boolean')return null;
 const path=m.attachment_path??null,name=m.attachment_name??null;
 if(path!==null&&(typeof path!=='string'||!tenant||!path.startsWith(tenant+'/'+conversation+'/'+m.sender_id+'/')||path.includes('..')||path.includes('\\\\')||path.split('/').length!==4||!path.split('/')[3]))return null;
 if(name!==null&&typeof name!=='string')return null;
 return {id:m.id,conversation_id:conversation,sender_name:m.sender_name,content:m.content,sent_at:m.created_at,
 created_at:new Date(m.created_at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}),mine:m.sender_id===user,read:m.read,attachment_path:typeof path==='string'?path:null,attachment_name:typeof name==='string'?name:null};
}
export function scopedInboxSnapshot(rows:unknown,conversation:string,user:string,tenant:string){
 if(!Array.isArray(rows))throw Error('Invalid conversation snapshot');
 const result=new Map<string,ScopedInboxMessage>();
 for(const row of rows){const message=scopedInboxMessage(row,conversation,user,tenant);if(!message||result.has(message.id))throw Error('Invalid conversation snapshot');result.set(message.id,message);}
 return [...result.values()].sort((a,b)=>Date.parse(a.sent_at)-Date.parse(b.sent_at)||a.id.localeCompare(b.id));
}
export function mergeInboxMessages(snapshot:ScopedInboxMessage[],live:ScopedInboxMessage[],conversation:string){
 if([...snapshot,...live].some(m=>m.conversation_id!==conversation))throw Error('Conversation changed');
 const result=new Map(snapshot.map(m=>[m.id,m]));
 for(const message of live)if(!result.has(message.id))result.set(message.id,message);
 return [...result.values()].sort((a,b)=>Date.parse(a.sent_at)-Date.parse(b.sent_at)||a.id.localeCompare(b.id));
}
