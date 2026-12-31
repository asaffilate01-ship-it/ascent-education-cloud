import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const org='unipathway'
const sha=b=>createHash('sha256').update(b).digest('hex')
const pins=['8aba923ba2630e4fffc90eeab216d7e6e8265c2b748319e185cc0b414a8024f7','bcedbd73f7c8b535bfb6218b4db4a43995b46ba70f3b3200e0aa07db3ab65ef9']

export function configuredCatalogues(env){
 return [env.EDU_MS3_CATALOGUE,env.EDU_MS4_CATALOGUE].filter(Boolean).map(path=>readFileSync(path))
}

// Build a private index once per worker. Never accept pins or rows from a release.
export function microsoftIndex(catalogues){
 const byCourse=new Map()
 for(const bytes of catalogues){
  const n=pins.indexOf(sha(bytes))
  assert(n>=0,'Unknown Microsoft catalogue')
  for(const r of JSON.parse(bytes)){
   if(r.org!==org)continue
   assert(r.approved===false && r.version==='MS'+(3+n)+'-'+r.exam+'-'+org)
   if(!byCourse.has(r.id))byCourse.set(r.id,new Map())
   byCourse.get(r.id).set(r.version,r)
  }
 }
 return (course,data,history=[])=>{
  const known=byCourse.get(course)
  const microsoft=v=>typeof v==='string' && /^MS[0-9]+-/.test(v)
  if(!known&&!microsoft(data.version)&&!history.some(microsoft))return null
  const row=known?.get(data.version)
  assert(row,'Missing Microsoft edition or course binding')
  assert(history.every(v=>v===row.version ||
   (row.version.startsWith('MS4-') && v==='MS3-'+row.exam+'-'+org)),'Microsoft downgrade or identity change')
  assert.deepEqual(Object.keys(data).sort(),['modules','title','version'])
  assert(Array.isArray(data.modules)&&data.modules.length===row.classes)
  const learner={title:data.title,version:data.version,classes:data.modules}
  assert(sha(JSON.stringify(learner))===row.projected,'Incorrect Microsoft projection')
  return {learner,exam:row.exam,bankHash:row.bank,courseHash:row.course}
 }
}

// Trusted server only. Caller verifies staff membership, MFA and current clearance.
export function microsoftDraft(client,tenant,release,catalogue){
 assert.deepEqual(client.scope(),{org,tenant})
 const snapshot=client.inbox()
 const event=snapshot.find(x=>x.id===release)
 assert(event?.stage==='approved'&&Number.isSafeInteger(event.revision)&&event.revision>0)
 const previous=snapshot.filter(x=>x.course===event.course&&x.id!==release)
 assert(previous.every(x=>x.revision<event.revision))
 const data=client.read(release)
 assert(sha(JSON.stringify(data))===event.digest,'Inbox changed')
 const verified=microsoftIndex([catalogue])(event.course,data,previous.map(x=>x.version))
 assert(verified)
 return {institution:org,tenant,release,revision:event.revision,course:event.course,...verified,state:'private_draft',published:false}
}
