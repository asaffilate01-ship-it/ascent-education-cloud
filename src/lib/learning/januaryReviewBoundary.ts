import {db} from '@/lib/db';
import type {Lesson} from '@/lib/structuredLessons';
export async function verifyJanuaryReviewBoundary(tenant:string,module:string,publishing:boolean){
 const r=await db.rpc('get_unipathway_january_pack_review',{t:tenant,m:module});
 const v=r.data;
 if(r.error||!v||v.contract!=='january-pack-review.v2'||v.tenant_id!==tenant||v.module_id!==module||v.draft_ready!==true)throw Error('January pack server review boundary (including institutional MFA enforcement) is not verified. Preview remains available; saving and publication are disabled.');
 if(publishing&&v.publish_enabled!==true)throw Error('Publication requires an assigned tutor and an enabled, academically accepted centre release gate.');
}
export async function publishJanuaryReviewedDraft(tenant:string,module:string,lesson:Lesson,note:string){
 return db.rpc('publish_unipathway_january_pack',{t:tenant,m:module,lid:lesson.id,expected_revision:lesson.revision,note:note.trim()});
}
