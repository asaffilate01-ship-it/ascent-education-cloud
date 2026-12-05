/** Public candidate preferences, never an institutional role or a qualification approval. */
export const recruitmentRoles=[{id:'tutor',label:'Part-time tutor'},{id:'coordinator',label:'Full-time course coordinator'},{id:'iqa',label:'Full-time Internal Quality Assurer (IQA)'}] as const;
export const recruitmentSubjects=[{id:'stem',label:'STEM tuition'},{id:'ielts',label:'IELTS / English'},{id:'accounting',label:'Accountancy / ACCA'},{id:'business',label:'Business / commerce'},{id:'technology',label:'Technology'}] as const;
export const recruitmentModes=[{id:'online',label:'Online'},{id:'centre',label:'In class · Jhelum'},{id:'both',label:'Online and in class'}] as const;
export const recruitmentLevels=[{id:'school',label:'Years 9–12'},{id:'language',label:'IELTS / language preparation'},{id:'certification',label:'Professional certification preparation'},{id:'level3',label:'Level 3'},{id:'level4',label:'Level 4'},{id:'level5',label:'Level 5'},{id:'level6',label:'Level 6'},{id:'professional',label:'Professional qualifications'},{id:'unsure',label:'Discuss with UniPathway'}] as const;
export type CandidateProfile={role:string;subject:string;location:string;mode:string;qualifications:string;experience_years:number;availability:string;maximum_level:string};
const text=(v:unknown,min:number,max:number):v is string=>typeof v==='string'&&v.trim().length>=min&&v.length<=max&&!Array.from(v).some(character=>{const code=character.charCodeAt(0);return code<=8||code===11||code===12||(code>=14&&code<=31)||code===127;});
const known=(v:unknown,options:readonly {id:string}[])=>typeof v==='string'&&options.some(o=>o.id===v);
export function readCandidateProfile(value:unknown):CandidateProfile|null{
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const p=value as Record<string,unknown>;
 if(Object.keys(p).sort().join(',')!=='availability,experience_years,location,maximum_level,mode,qualifications,role,subject'||!known(p.role,recruitmentRoles)||!known(p.subject,recruitmentSubjects)||!known(p.mode,recruitmentModes)||!known(p.maximum_level,recruitmentLevels)||!text(p.location,2,100)||/[\r\n]/.test(p.location)||!text(p.qualifications,3,500)||!text(p.availability,3,400)||typeof p.experience_years!=='number'||!Number.isSafeInteger(p.experience_years)||p.experience_years<0||p.experience_years>60||(p.role!=='tutor'&&p.mode!=='centre'))return null;
 return {role:p.role as string,subject:p.subject as string,mode:p.mode as string,maximum_level:p.maximum_level as string,location:p.location.trim(),qualifications:p.qualifications.trim(),availability:p.availability.trim(),experience_years:p.experience_years};
}
export function candidateLabel(value:string,options:readonly {id:string;label:string}[]){return options.find(o=>o.id===value)?.label||'To confirm';}
