const school=document.documentElement.dataset.school
const de=school==='traindirekt'
const region=de?'DE':school==='unipathway'?'PK':'UK'
const endpoint='https://itechlounge.co.uk'
const input=document.querySelector('input'),select=document.querySelector('select')
const results=document.querySelector('section'),status=document.querySelector('[role=status]')
const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text})
const snapshot={"version":"2026-12-22.1","courses":[{"courseId":"AV-001","route":0,"title":"NCFE • Aviation Operations on the Ground (Knowledge)","level":"L2","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":true,"dispatch":false},{"courseId":"AV-002","route":1,"title":"NCFE • Introduction to Cabin Crew","level":"L2","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-003","route":2,"title":"NCFE • Travel and Tourism, Aviation certificate","level":"L3","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-004","route":3,"title":"NCFE • Travel and Tourism, Aviation diploma","level":"L3","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-005","route":4,"title":"OTHM • Airline, Airport and Aviation Management","level":"L4","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-006","route":5,"title":"OTHM • Airline, Airport and Aviation Management","level":"L5","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-007","route":6,"title":"OTHM • Logistics and Supply Chain Management","level":"L6","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-008","route":7,"title":"OTHM • Logistics and Supply Chain Management","level":"L7","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-009","route":8,"title":"Passenger Ground Services","level":"IATA","topics":20,"mock":{"count":100,"minutes":180,"book":"Closed"},"ground":true,"dispatch":false},{"courseId":"AV-010","route":9,"title":"Airport Ramp Services with IGOM","level":"IATA","topics":20,"mock":{"count":100,"minutes":180,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-011","route":10,"title":"Foundation in Travel and Tourism with Amadeus","level":"IATA","topics":20,"mock":{"count":80,"minutes":120,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-012","route":11,"title":"Cargo Introductory Diploma","level":"IATA","topics":20,"mock":{"count":100,"minutes":180,"book":"Open"},"ground":false,"dispatch":false},{"courseId":"AV-013","route":12,"title":"Airport services and accessibility","level":"Professional","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-014","route":13,"title":"Cabin hospitality and aviation English","level":"Professional","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-015","route":14,"title":"Flight planning and dispatch","level":"Professional","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":true},{"courseId":"AV-016","route":15,"title":"Airline operations control","level":"Professional","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":true},{"courseId":"AV-017","route":16,"title":"Private jet handling and VIP concierge","level":"Professional","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-018","route":17,"title":"Charter brokerage and scheduling","level":"Professional","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-019","route":18,"title":"Air cargo and freight forwarding","level":"Professional","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-020","route":19,"title":"Airline systems and reservations","level":"Professional","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-021","route":20,"title":"Airport IT, data and AI","level":"Professional","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-022","route":21,"title":"Defensive IT and software testing","level":"Professional","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-023","route":22,"title":"Rail, transfers and airline retail","level":"Professional","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-024","route":23,"title":"Aviation German and workplace communication","level":"Professional","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-025","route":24,"title":"Human factors and safety awareness","level":"Professional","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-026","route":25,"title":"Amadeus, Sabre and Travelport reservations","level":"Certification","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-027","route":26,"title":"Microsoft Power BI data analysis","level":"Certification","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-028","route":27,"title":"AWS cloud foundations","level":"Certification","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false},{"courseId":"AV-029","route":28,"title":"CompTIA IT support","level":"Certification","topics":4,"mock":{"count":12,"minutes":18,"book":"Closed"},"ground":false,"dispatch":false}]}
const selectRoutes=rows=>rows.filter(row=>{
  if(school==='skillfinch')return !/^L[4-7]$/.test(row.level)
  if(school==='aldermere')return /^L[4-7]$/.test(row.level)
  if(school==='dispatchdeck')return row.dispatch
  return true
})
let rows=selectRoutes(snapshot.courses), online=false
for(const level of new Set(rows.map(x=>x.level)))select.add(new Option(level,level))
function render(){
  const visible=rows.filter(x=>(!select.value||x.level===select.value)&&
    [x.title,x.courseId,x.level].join(' ').toLowerCase().includes(input.value.toLowerCase().trim()))
  results.replaceChildren()
  status.textContent=visible.length+(de?' Lernwege · ':' study routes · ')+(online?(de?'Aktueller Katalog':'Connected catalogue'):(de?'Lokaler Katalog':'Bundled catalogue'))
  for(const row of visible){
    const card=node('article',''),actions=node('footer','')
    card.append(node('small',row.courseId+'   /   '+row.level),node('h2',row.title),
      node('p',row.topics+(de?' Themen · ':' topics · ')+row.mock.count+(de?' Übungsfragen':' practice questions')))
    for(const [index,title] of [[10,de?'Praxis':'Open lab'],[9,de?'Lernen':'Study & practice']]){
      const a=node('a',title+' ↗')
      a.href=endpoint+'/aviation.html?country='+region+'#'+index+'/'+row.route
      a.referrerPolicy='no-referrer'
      actions.append(a)
    }
    card.append(actions);results.append(card)
  }
}
input.oninput=select.onchange=render
render()
try {
  const response=await fetch(endpoint+'/api/aviation/v1/catalogue',{credentials:'omit',redirect:'error',
    referrerPolicy:'no-referrer',signal:AbortSignal.timeout(5000)})
  const body=await response.json()
  if(response.ok && body.version===snapshot.version && body.courses.length===snapshot.courses.length &&
     snapshot.courses.every((c,i)=>JSON.stringify(c)===JSON.stringify(body.courses[i]))){
    rows=selectRoutes(body.courses);online=true;render()
  }
}catch{/* The pinned offline list stays usable. */}
