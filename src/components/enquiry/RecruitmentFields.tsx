import {recruitmentRoles,recruitmentSubjects,recruitmentModes,recruitmentLevels} from '../../../supabase/functions/_shared/recruitment-profile';
export type CandidateDraft={role:string;subject:string;location:string;mode:string;qualifications:string;experience_years:string;availability:string;maximum_level:string};
export const emptyCandidate:CandidateDraft={role:'',subject:'',location:'',mode:'',qualifications:'',experience_years:'',availability:'',maximum_level:''};
const control='mt-1 block min-h-12 w-full min-w-0 rounded-lg border bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
export default function RecruitmentFields({value,onChange}:{value:CandidateDraft;onChange:(value:CandidateDraft)=>void}){
 const set=(key:keyof CandidateDraft,v:string)=>onChange({...value,[key]:v,...(key==='role'&&v!=='tutor'?{mode:'centre'}:{})});
 const select=(key:keyof CandidateDraft,label:string,options:readonly {id:string;label:string}[]) => <label className="block min-w-0 text-sm font-semibold" htmlFor={'candidate-'+key}>{label}<select id={'candidate-'+key} required value={value[key]} onChange={e=>set(key,e.target.value)} className={control}><option value="">Choose an option</option>{options.map(o=><option value={o.id} key={o.id}>{o.label}</option>)}</select></label>;
 return <section aria-labelledby="candidate-profile-heading" className="mb-5 space-y-4 rounded-xl border bg-secondary/20 p-3 sm:p-4">
 <div><h4 id="candidate-profile-heading" className="font-bold">Your academic profile</h4><p className="mt-1 text-sm text-muted-foreground">All fields are self-reported. Formal qualifications and references will be checked separately.</p></div>
 <div className="grid min-w-0 gap-3 sm:grid-cols-2">
 {select('role','Role of interest *',recruitmentRoles)}
 {select('subject','Subject or specialism *',recruitmentSubjects)}
 <label htmlFor="candidate-location" className="text-sm font-semibold">City / location *<input id="candidate-location" required minLength={2} maxLength={100} value={value.location} onChange={e=>set('location',e.target.value)} className={control} placeholder="e.g. Jhelum"/></label>
 {select('mode','Preferred working format *',value.role==='coordinator'||value.role==='iqa'?recruitmentModes.filter(o=>o.id==='centre'):recruitmentModes)}
 {select('maximum_level','Highest level you can teach or support *',recruitmentLevels)}
 <label htmlFor="candidate-experience_years" className="text-sm font-semibold">Relevant experience (years) *<input id="candidate-experience_years" type="number" required min={0} max={60} step={1} value={value.experience_years} onChange={e=>set('experience_years',e.target.value)} className={control}/></label>
 </div>
 <label className="block text-sm font-semibold" htmlFor="candidate-qualifications">Relevant qualifications and certifications *<textarea id="candidate-qualifications" required minLength={3} maxLength={500} rows={3} value={value.qualifications} onChange={e=>set('qualifications',e.target.value)} className={control} placeholder="Qualification, subject and institution (no certificate numbers)"/></label>
 <label className="block text-sm font-semibold" htmlFor="candidate-availability">Availability (days and times, Pakistan time) *<textarea id="candidate-availability" required minLength={3} maxLength={400} rows={2} value={value.availability} onChange={e=>set('availability',e.target.value)} className={control} placeholder="e.g. Monday–Thursday, 4–8 pm"/></label>
 </section>;
}
