/** A write acknowledgement is not inferred from an ID alone. Match the
 * exact submitted metadata; an uncertain response is NOT proof of rollback.
 * The caller must still use the existing server-side storage/RLS policies.
 */
export type MaterialDraftIntent={
 id:string;tenant_id:string;module_id:string;created_by:string;title:string;
 kind:string;object_path:string;class_session_id:string|null;publication_status:'draft';
};
export const materialDraftFields='id,tenant_id,module_id,created_by,title,kind,object_path,class_session_id,publication_status';
export function matchesMaterialDraftReceipt(value:unknown,intent:MaterialDraftIntent):boolean{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const r=value as Record<string,unknown>;
 return Object.keys(intent).every(key=>r[key]===intent[key as keyof MaterialDraftIntent]);
}
export function validMaterialDraftFile(file:{size:number;type:string}|null,accepted:readonly string[]):boolean{
 return !!file&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=25*1024*1024&&accepted.includes(file.type);
}
export function validMaterialClassSelection(moduleId:string,classId:string,preparatoryOnly:boolean,classes:readonly {id:string;module_id:string;status:string}[]):boolean{
 if(!moduleId)return false;
 return classId? !preparatoryOnly&&classes.some(c=>c.id===classId&&c.module_id===moduleId&&c.status!=='cancelled'):preparatoryOnly;
}
