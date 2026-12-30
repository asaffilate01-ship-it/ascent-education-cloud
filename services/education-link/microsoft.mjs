import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const sha=b=>createHash('sha256').update(b).digest('hex')
// Backend only. Supply a link instance bound by the trusted institution runner.
// Recheck staff membership and MFA in the caller. Returns draft data only.
export function microsoftDraft(client,tenant,release,catalogue){
 assert.deepEqual(client.scope(),{org:'unipathway',tenant})
 assert(['8aba923ba2630e4fffc90eeab216d7e6e8265c2b748319e185cc0b414a8024f7','7d8da0c186b84128048f9c8f02b41aca463b9a59db85b0de89f613e68e89acb6'].includes(sha(catalogue)))
 const inbox=client.inbox(),event=inbox.find(x=>x.id===release)
 assert(event?.stage==='approved'&&!inbox.some(x=>x.course===event.course&&x.revision>event.revision))
 const row=JSON.parse(catalogue).find(x=>x.id===event.course&&x.org==='unipathway')
 assert(row&&row.approved===false)
 const data=client.read(release)
 assert.equal(data.version,row.version)
 assert.equal(data.modules.length,row.classes)
 const learner={title:data.title,version:data.version,classes:data.modules}
 assert.equal(sha(JSON.stringify(learner)),row.projected)
 return {institution:'unipathway',tenant,release,revision:event.revision,course:event.course,exam:row.exam,learner,state:'private_draft',published:false}
}
