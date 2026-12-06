export type KnowledgeDocument={id:string;tenant_id:string;title:string;source_text:string;visibility:'student'|'staff';content_reference:string;content_revision:number;approval_status:'draft'|'approved'|'withdrawn';created_by:string|null;last_edited_by:string|null;reviewed_by:string|null};
export type KnowledgeCitation={document_id:string;chunk_index:number;revision:number;title:string;excerpt:string;source_reference:string;rank:number};
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length>0&&v.length<=max;
export function readKnowledgeDocuments(value:unknown,tenant:string):KnowledgeDocument[]{
 if(!Array.isArray(value)||value.length>1000||new Set(value.map(v=>v?.id)).size!==value.length||value.some(v=>!v||!text(v.id,100)||v.tenant_id!==tenant||!text(v.title,200)||!text(v.source_text,200000)||!text(v.content_reference,500)||!['student','staff'].includes(v.visibility)||!['draft','approved','withdrawn'].includes(v.approval_status)||!Number.isSafeInteger(v.content_revision)||v.content_revision<1||[v.created_by,v.last_edited_by,v.reviewed_by].some(x=>x!==null&&!text(x,100))))throw Error('Unverified knowledge documents');
 return value;
}
export function readKnowledgeCitations(value:unknown):KnowledgeCitation[]{
 if(!Array.isArray(value)||value.length>10||value.some(v=>!v||!text(v.document_id,100)||!text(v.title,200)||!text(v.excerpt,1800)||!text(v.source_reference,500)||!Number.isSafeInteger(v.chunk_index)||v.chunk_index<0||!Number.isSafeInteger(v.revision)||v.revision<1||typeof v.rank!=='number'||!Number.isFinite(v.rank)||v.rank<0)||new Set(value.map(v=>v.document_id+':'+v.revision+':'+v.chunk_index)).size!==value.length)throw Error('Unverified knowledge passages');
 return value;
}
export function canApproveKnowledge(d:KnowledgeDocument,userId:string):boolean{
 return !!d.created_by&&!!d.last_edited_by&&d.created_by!==userId&&d.last_edited_by!==userId;
}
