// Node 24, server only. Import the connector runtime from the same reviewed release.
export const participant='unipathway'
export function mountAcademy({journal,handler,deliver,assignments,resolve,transport}){
  const channels=new Map()
  for(const pair of assignments){
    if(pair.peer!==participant||channels.has(pair.assignmentRef)) throw Error('Invalid assignment')
    const id=pair.assignmentRef
    const connection=journal.attach(pair,token=>resolve(id,token))
    channels.set(id,{run:handler(connection),connection})
  }
  return {
    async request(id,req){
      const route=channels.get(id)
      if(!route)return new Response(null,{status:403,headers:{'Cache-Control':'no-store'}})
      return route.run(req)
    },
    async flush(id){
      const channel=channels.get(id)
      if(!channel)throw Error('Unknown assignment')
      return deliver(channel.connection,(path,init)=>transport(id,path,init))
    }
  }
}
