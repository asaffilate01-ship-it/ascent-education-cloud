/** January 2027 proposed/public fee schedule, in whole PKR. This is not a checkout price or an invoice. */
export type FeeMode='online'|'centre';
export type FeeProgramme='tuition'|'ielts'|'acca'|'technology';
export type FeeOption={id:string;label:string;online:number;centre:number;unit:string;availability?:string};
export const feeOptions:Record<FeeProgramme,readonly FeeOption[]>={
 tuition:[
  {id:'pk9',label:'Pakistan board · Class 9',online:3000,centre:4000,unit:'month for 2 subjects'},
  {id:'pk10',label:'Pakistan board · Class 10',online:3500,centre:4500,unit:'month for 2 subjects'},
  {id:'pk11',label:'Pakistan board · Class 11',online:4000,centre:5000,unit:'month for 2 subjects'},
  {id:'pk12',label:'Pakistan board · Class 12',online:4500,centre:5500,unit:'month for 2 subjects'},
  {id:'intl9',label:'International board · Class 9 / O Level',online:6000,centre:8000,unit:'month for 2 subjects'},
  {id:'intl10',label:'International board · Class 10 / IGCSE',online:7000,centre:11000,unit:'month for 2 subjects'},
  {id:'intl11',label:'International board · Class 11 / AS',online:9000,centre:13000,unit:'month for 2 subjects'},
  {id:'intl12',label:'International board · Class 12 / A Level',online:10000,centre:14000,unit:'month for 2 subjects'},
 ],
 ielts:[{id:'ielts8',label:'Academic or General Training · 8 weeks',online:14000,centre:18000,unit:'8-week course'}],
 acca:[
  {id:'foundation',label:'FA1, MA1, FA2, MA2',online:15000,centre:18000,unit:'paper (12 weeks)',availability:'Ask about availability; initial launch prioritises Applied Knowledge and Applied Skills.'},
  {id:'knowledge',label:'BT, MA, FA',online:17000,centre:22000,unit:'paper (12 weeks)'},
  {id:'skills',label:'LW, PM, TX, FR, AA, FM',online:22000,centre:27000,unit:'paper (12 weeks)'},
  {id:'essential',label:'SBL, SBR',online:28000,centre:35000,unit:'paper (12 weeks)',availability:'Ask about later intake availability.'},
  {id:'options',label:'AFM, APM, ATX, AAA',online:28000,centre:35000,unit:'paper (12 weeks)',availability:'Ask about later intake availability.'},
 ],
 technology:[
  {id:'intro',label:'Introduction to Coding',online:6000,centre:8000,unit:'8-week course',availability:'Later launch; register interest.'},
  {id:'python',label:'Python',online:8000,centre:10000,unit:'8-week course',availability:'January planning priority; confirm the specific course scope, tutor capacity and intake with admissions. Django or extended projects may require separate arrangements.'},
  {id:'web',label:'Web Development',online:10000,centre:12000,unit:'8-week course',availability:'January planning priority; confirm the specific web course scope, tutor capacity and intake with admissions. Full-stack and mobile extensions may require separate arrangements.'},
  {id:'fullstack',label:'Full-Stack Fundamentals',online:12000,centre:15000,unit:'8-week course',availability:'Later launch; register interest.'},
  {id:'ai',label:'Artificial Intelligence',online:15000,centre:18000,unit:'8-week course'},
  {id:'genai',label:'Generative AI',online:18000,centre:20000,unit:'8-week course'},
  {id:'agentic',label:'Agentic AI',online:20000,centre:22000,unit:'8-week course',availability:'Confirm launch availability.'},
  {id:'database',label:'Database and SQL',online:11000,centre:13000,unit:'8-week course',availability:'Later launch; register interest.'},
  {id:'ml',label:'Machine Learning',online:18000,centre:22000,unit:'8-week course',availability:'Register interest and confirm the next intake.'},
  {id:'ethical',label:'Ethical Hacking',online:18000,centre:22000,unit:'8-week course',availability:'Register interest and confirm the next intake.'},
  {id:'azure',label:'Microsoft Azure',online:18000,centre:20000,unit:'8-week course',availability:'Register interest and confirm the next intake.'},
  {id:'gcp',label:'Google Cloud',online:18000,centre:20000,unit:'8-week course',availability:'Register interest and confirm the next intake.'},
  {id:'analytics',label:'Data Analytics',online:14000,centre:16000,unit:'8-week course',availability:'Register interest and confirm the next intake.'},
  {id:'devops',label:'DevOps Fundamentals',online:20000,centre:22000,unit:'8-week course',availability:'Register interest and confirm the next intake.'},
  {id:'networking',label:'Networking Fundamentals',online:13000,centre:16000,unit:'8-week course',availability:'Register interest and confirm the next intake.'},
  {id:'office',label:'Microsoft Office and Digital Skills',online:4000,centre:7000,unit:'8-week course',availability:'Register interest and confirm the next intake.'},
  {id:'design',label:'UI/UX Design',online:12000,centre:15000,unit:'8-week course',availability:'Register interest and confirm the next intake.'},
  {id:'cloud',label:'Cloud (Azure / Google Cloud)',online:18000,centre:20000,unit:'8-week course',availability:'Confirm the specific preparation track and availability.'},
  {id:'aws',label:'AWS Cloud',online:20000,centre:22000,unit:'8-week course',availability:'Confirm the AWS preparation track and availability. External exam fees are separate.'},
  {id:'cyber',label:'Cybersecurity Fundamentals',online:16000,centre:18000,unit:'8-week course',availability:'Later launch; register interest.'},
 ],
};
/** Individual paper selection is an enquiry preference, not confirmed entry or a scheduled class. */
export const accaPapers=[
 {code:'FA1',label:'Recording Financial Transactions',band:'foundation'},
 {code:'MA1',label:'Management Information',band:'foundation'},
 {code:'FA2',label:'Maintaining Financial Records',band:'foundation'},
 {code:'MA2',label:'Managing Costs and Finance',band:'foundation'},
 {code:'BT',label:'Business and Technology',band:'knowledge'},
 {code:'MA',label:'Management Accounting',band:'knowledge'},
 {code:'FA',label:'Financial Accounting',band:'knowledge'},
 {code:'LW',label:'Corporate and Business Law',band:'skills'},
 {code:'PM',label:'Performance Management',band:'skills'},
 {code:'TX',label:'Taxation',band:'skills'},
 {code:'FR',label:'Financial Reporting',band:'skills'},
 {code:'AA',label:'Audit and Assurance',band:'skills'},
 {code:'FM',label:'Financial Management',band:'skills'},
 {code:'SBL',label:'Strategic Business Leader',band:'essential'},
 {code:'SBR',label:'Strategic Business Reporting',band:'essential'},
 {code:'AFM',label:'Advanced Financial Management',band:'options'},
 {code:'APM',label:'Advanced Performance Management',band:'options'},
 {code:'ATX',label:'Advanced Taxation',band:'options'},
 {code:'AAA',label:'Advanced Audit and Assurance',band:'options'},
] as const;
export function accaPaperForBand(band:string,code:unknown){
 return accaPapers.find(p=>p.band===band&&p.code===code);
}
export const feeProgrammes=[{id:'tuition',label:'Classes 9–12 tuition',area:'tuition'},{id:'ielts',label:'IELTS preparation',area:'languages'},{id:'acca',label:'ACCA preparation',area:'accounting'},{id:'technology',label:'Technology and AI',area:'technology'}] as const;
export function feeProgramme(value:unknown):FeeProgramme|undefined{return feeProgrammes.find(p=>p.id===value)?.id;}
export function feeQuote(programme:FeeProgramme,optionId:string,mode:FeeMode){
 const option=feeOptions[programme].find(x=>x.id===optionId);
 return option&&(mode==='online'||mode==='centre')?{option,amount:option[mode],onlineSaving:option.centre-option.online}:null;
}
export const formatPkr=(amount:number)=>'PKR '+new Intl.NumberFormat('en-PK',{maximumFractionDigits:0}).format(amount);

/** Fee selections are public catalogue IDs only, never client-provided prices. */
export function feeSelectionFromParams(params:URLSearchParams){
 const programme=feeProgramme(params.get('fee_programme'));
 if(!programme)return null;
 const mode=params.get('mode');
 if(mode!=='online'&&mode!=='centre')return null;
 return feeQuote(programme,params.get('fee_option')||'',mode);
}
export function feeEnquiryNote(params:URLSearchParams){
 const programme=feeProgrammes.find(p=>p.id===params.get('fee_programme')&&p.area===params.get('area'));
 if(!programme||params.get('campaign')!=='jan2027'||params.get('interest')!=='study')return '';
 const quote=feeSelectionFromParams(params);
 if(!quote)return '';
 const paper=programme.id==='acca'?accaPaperForBand(quote.option.id,params.get('fee_paper')):undefined;
 return '\nFee guide selection: '+(paper?paper.code+' — '+paper.label:quote.option.label)+' · '+formatPkr(quote.amount)+' per '+quote.option.unit+'. Please confirm the current fee, inclusions and availability; this is not a booking or payment.';
}

/** Public fee-guide navigation state. Prices always come from the catalogue. */
export type FeeGuideSelection={programme:FeeProgramme;optionId:string;mode:FeeMode;paperCode:string};
export function readFeeGuideSelection(params:URLSearchParams):FeeGuideSelection {
 const programme=feeProgramme(params.get('programme'))||'tuition';
 const optionId=feeOptions[programme].find(option=>option.id===params.get('option'))?.id||feeOptions[programme][0].id;
 const paperCode=programme==='acca'?accaPaperForBand(optionId,params.get('paper'))?.code||'':'';
 const mode=params.get('mode')==='centre'?'centre':'online';
 return {programme,optionId,mode,paperCode};
}
/** Preserve campaign attribution while replacing only fee-guide selection fields. */
export function feeGuideSearchParams(params:URLSearchParams,selection:FeeGuideSelection):URLSearchParams {
 const next=new URLSearchParams(params);
 next.set('programme',selection.programme);
 next.set('option',selection.optionId);
 next.set('mode',selection.mode);
 if(selection.programme==='acca'&&accaPaperForBand(selection.optionId,selection.paperCode))next.set('paper',selection.paperCode);
 else next.delete('paper');
 return next;
}

/** Explicit public comparison links only. A wider academy pathway is not
 * automatically the priced short course, a confirmed offer or exam entry. */
export function academyFeeLinks(kind:'tech'|'finance',trackId:string){
 const mapping:Readonly<Record<string,readonly {programme:FeeProgramme;option:string;label:string}[]>>={
  'tech:cert-aws':[{programme:'technology',option:'aws',label:'Compare AWS course fees'}],
  'tech:python':[{programme:'technology',option:'python',label:'Compare indicative Python course fees'}],
  'tech:web':[{programme:'technology',option:'web',label:'Compare indicative Web Development fees'},{programme:'technology',option:'fullstack',label:'Compare indicative Full-Stack Fundamentals fees'}],
  'tech:ai':[{programme:'technology',option:'ai',label:'Compare indicative AI course fees'}],
  'tech:generative-ai':[{programme:'technology',option:'genai',label:'Compare indicative Generative AI fees'}],
  'tech:cloud':[{programme:'technology',option:'cloud',label:'Compare indicative Azure / Google Cloud fees'},{programme:'technology',option:'aws',label:'Compare AWS course fees'}],
  'finance:acca-prep':[{programme:'acca',option:'knowledge',label:'Compare indicative ACCA paper fees'}],
 };
 const key=kind+':'+trackId;
 const rows=Object.hasOwn(mapping,key)?mapping[key]:[];
 return rows.map(row=>{
  if(!feeOptions[row.programme].some(o=>o.id===row.option))throw Error('Invalid fee comparison mapping');
  return {label:row.label,to:'/fees?'+new URLSearchParams({programme:row.programme,option:row.option}).toString()};
 });
}
