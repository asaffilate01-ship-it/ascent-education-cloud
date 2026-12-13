/** Shared local-file format, no account IDs, credentials or academic records. Not a verified credential. */
export const CAREER_DRAFT_FORMAT="xpertjobs-career-draft.v1";
export const CAREER_DRAFT_MAX_BYTES=32768;
export const CAREER_DRAFT_SOURCES=["xpertjobs","unipathway","skillfinch","traindirekt","vmlab"] as const;
export const CV_FIELDS={role:120,summary:1200,skills:1600,evidence:2400,education:1200} as const;
export type CareerFields={ [K in keyof typeof CV_FIELDS]:string };
export type CareerDraftFile={format:typeof CAREER_DRAFT_FORMAT;source:typeof CAREER_DRAFT_SOURCES[number];draft:CareerFields};
const exact=(value:unknown,keys:string[]):value is Record<string,unknown>=>!!value&&typeof value==="object"&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.prototype.hasOwnProperty.call(value,k));
const contact=/(?:\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|\+?\d[\d ().-]{7,}\d)/i;
export function parseCareerDraft(input:unknown):CareerDraftFile|null{
 if(!exact(input,["format","source","draft"])||input.format!==CAREER_DRAFT_FORMAT||!CAREER_DRAFT_SOURCES.some(s=>s===input.source)||!exact(input.draft,Object.keys(CV_FIELDS)))return null;
 const draft=input.draft as Record<string,unknown>;
 for(const [key,max] of Object.entries(CV_FIELDS)){const value=draft[key];if(typeof value!=="string"||value.length>max||contact.test(value)||Array.from(value).some(ch=>{const code=ch.charCodeAt(0);return code<32&&code!==9&&code!==10&&code!==13;}))return null;}
 if(!(draft.role as string).trim())return null;
 const result={format:CAREER_DRAFT_FORMAT,source:input.source,draft:Object.fromEntries(Object.keys(CV_FIELDS).map(k=>[k,draft[k]]))} as CareerDraftFile;
 return new TextEncoder().encode(JSON.stringify(result)).length<=CAREER_DRAFT_MAX_BYTES?result:null;
}
export function readCareerDraftText(text:string):CareerDraftFile|null{
 if(text.length>CAREER_DRAFT_MAX_BYTES||new TextEncoder().encode(text).length>CAREER_DRAFT_MAX_BYTES)return null;
 try{return parseCareerDraft(JSON.parse(text));}catch{return null;}
}
export function makeCareerDraft(source:CareerDraftFile["source"],draft:CareerFields){return parseCareerDraft({format:CAREER_DRAFT_FORMAT,source,draft});}
