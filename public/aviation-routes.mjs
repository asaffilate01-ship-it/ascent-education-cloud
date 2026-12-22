// Practice links are related subjects, never a qualification crosswalk.
export const national={
 UK:[
 ['England · 16–19, adult skills and apprenticeships','Check funded provider, age, residency, postcode and programme start. Search ground handling, passenger service and operations vacancies.',0,'https://www.gov.uk/apply-apprenticeship'],
 ['Scotland · Modern Apprenticeships','Search vacancies and confirm framework and SCQF level with the provider.',12,'https://www.apprenticeships.scot/'],
 ['Wales · apprenticeships','Check an available framework and Welsh training provider with Careers Wales.',19,'https://careerswales.gov.wales/'],
 ['Northern Ireland · apprenticeships','Check employer, provider and local programme conditions with nidirect.',18,'https://www.nidirect.gov.uk/'],
 ['Higher technical and university progression','Check course designation, provider and learner finance separately. Refer L4–L7 enquiries to Aldermere or the awarding institution.',20,'https://www.gov.uk/student-finance'],
 ['UK CAA · operator training','Confirm the airline’s operational control training and assessment requirements. No automatic FAA conversion.',15,'https://www.caa.co.uk/']
 ],
 DE:[
 ['Ausbildung · Luftverkehrskaufmann/-frau','Ausbildungsbetrieb, Berufsschule und zuständige Kammer prüfen.',19,'https://web.arbeitsagentur.de/berufenet/beruf/6928'],
 ['Praktikum und Berufseinstieg','Mit dem Betrieb Aufgaben, Betreuung, Vergütung und Zugang zum Flughafen klären.',23,'https://www.arbeitsagentur.de/'],
 ['Bildungsgutschein · AZAV','Vor Kursbeginn Förderzusage sowie Träger- und Maßnahmezulassung prüfen.',12,'https://www.arbeitsagentur.de/karriere-und-weiterbildung/bildungsgutschein'],
 ['Duales Studium und Hochschule','Zulassung, Partnerbetrieb und Anerkennung mit der Hochschule klären.',20,'https://www.hochschulkompass.de/'],
 ['IHK · Weiterbildung','Prüfungsordnung, Zulassung und zuständige Kammer ermitteln.',18,'https://www.ihk.de/'],
 ['LuftPersV §112 · Flugdienstberater','Anerkannte Ausbildung und Prüfung mit der zuständigen Stelle klären.',14,'https://www.gesetze-im-internet.de/luftpersv/__112.html']
 ],
 PK:[
 ['Punjab · UniPathway Jhelum','Check PSDA registration, permitted premises and programme scope. Other provinces require local checks.',12,'https://icid.punjab.gov.pk/skills-development'],
 ['NAVTTC · NVQF and skills programmes','Check current trades, awarding body, approved institute, assessment and any sponsored intake.',18,'https://navttc.gov.pk/nvqf/'],
 ['TEVTA Punjab · technical education','Verify campus, trade, admissions dates and practical training arrangements.',21,'https://tevta.gop.pk/'],
 ['Overseas awards and school equivalence','Obtain written territorial permission and check any secondary or higher secondary equivalence with IBCC.',2,'https://ibcc.edu.pk/'],
 ['Degrees and progression','Verify institution, campus, degree pathway and recognition with HEC and the receiving university.',4,'https://www.hec.gov.pk/'],
 ['PCAA · Flight Operations Officer','Request written licence assessment and prior authority for supervised training.',14,'https://www.pcaa.gov.pk/']
 ]
}
export const shared=[
 ['IATA · independent exam preparation','Passenger, ramp, travel and cargo practice. Confirm ATC scope, materials and official registration separately.',8,2],
 ['NCFE · Level 2 and 3 study','Check exact qualification number, approved site and regulated or customised product.',0,8],
 ['OTHM · management progression','Confirm level, centre approval and territory. Higher study is a referral at SkillFinch.',4,8],
 ['Pearson BTEC · progression enquiry','Compare the exact UK or International specification and registration window.',12,8],
 ['Highfield · catering and service enquiry','Confirm the food safety or customer service product, trainer and assessment scope.',13,8],
 ['Qualifi · management enquiry','Check current management titles and progression terms with the receiving provider.',20,8],
 ['City & Guilds · ground services enquiry','Check a current replacement and workplace evidence before registration.',9,8],
 ['FAA and GCAA · overseas enquiries','Check jurisdiction, accepted training, experience and testing with each authority.',14,4],
 ['Private aviation and employer sponsorship','Agree the training brief, supervisor, fees and employer feedback for charter, FBO or airline roles.',16,5],
 ['Travel, reservations and rail','Practise booking recovery, transfers and airline retail with fictional records.',22,6],
 ['Airport technology and professional IT','Explore reservations systems, cloud, data analysis, IT support and human factors. Vendor exams are separate.',20,10],
 ['Self-funded classroom and online learning','Request tutor credentials, fee schedule, accessibility arrangements and cancellation terms.',25,1]
]
export function routeFinder(root,region,base='',school=''){
 const de=region==='DE'
 const heading=document.createElement('h2')
 heading.textContent=de?'Bildungswege und Anerkennung':'Find a training route'
 const intro=document.createElement('p')
 intro.textContent=de?'Orientierung auf Englisch. Keine Förderzusage oder automatische Gleichstellung. Übungen sind unabhängig.':'Guidance and related practice only. Confirm current availability, provider approval, funding and recognition for your location. No automatic level equivalence.'
 const filter=document.createElement('input')
 filter.type='search'
 filter.placeholder=de?'z. B. IHK, IATA':'Search routes or awarding bodies'
 filter.setAttribute('aria-label',filter.placeholder)
 const list=document.createElement('div')
 list.className='routes grid'
 root.replaceChildren(heading,intro,filter,list)
 const draw=()=>{
  list.replaceChildren()
  for(const [name,detail,id,target] of [...national[region],...shared]){
   if(!(name+' '+detail).toLowerCase().includes(filter.value.trim().toLowerCase()))continue
   const card=document.createElement('article')
   function add(tag,text,url){
    const el=document.createElement(tag)
    el.textContent=text
    if(url){el.href=url;el.referrerPolicy='no-referrer'}
    card.append(el)
   }
   add('small',typeof target==='string'?region:'UK / DE / PK')
   add('h3',name)
   add('p',detail)
   add('a',de?'Voraussetzungen ↗':'Check route ↗',typeof target==='string'?target:base+'#'+target)
   if(!(school==='skillfinch'&&id===4))add('a',de?'Passende Übung':'Related practice',base+'#10/'+id)
   if(region==='PK'&&id===14)add('a','Supervised experience planner',base+'#11')
   list.append(card)
  }
  if(!list.children.length)list.textContent=de?'Keine Treffer':'No matching routes'
 }
 filter.oninput=draw
 draw()
}
