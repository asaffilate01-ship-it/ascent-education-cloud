/** Public planning tool: no employer identity, personal data, commitments or funding approval. */
export const workforceSectors=['Technology and digital services','Finance and professional services','Manufacturing and logistics','Education and teacher development','Hospitality and service industries','Energy and infrastructure','Community and vocational skills'] as const;
export const organisationTypes=['Employer','Government or public body','Education provider','Foundation or development organisation'] as const;
export const fundingRoutes=['Employer-funded training','CSR or community investment','Development or grant funding (eligibility unverified)','Co-funded learner or cohort sponsorship','Funding to be explored'] as const;
export const workforceStages=[
 {title:'Assess skills demand',detail:'Collect job-role requirements, employer interviews and dated labour-market sources; distinguish observed evidence from assumptions.'},
 {title:'Design the programme',detail:'Define competency outcomes, delivery modes, tutor needs, qualification approvals and accessibility.'},
 {title:'Review funding and feasibility',detail:'Cost the delivery plan, validate eligibility and agree the financial responsibilities in writing.'},
 {title:'Confirm partners and quality',detail:'Verify institutional authority, curriculum permissions, staff competence and safeguarding.'},
 {title:'Deliver and monitor',detail:'Agree an authorised cohort, attendance, assessments, support and review checkpoints.'},
 {title:'Evaluate outcomes',detail:'Measure participation, completion and independently verified progression. Document limitations and avoid claiming unverified employment impact.'}
] as const;
export type WorkforceInput={organisation:string;sector:string;funding:string;learners:string;weeks:string;hours:string;completion:string};
const choice=(options:readonly string[],v:string)=>options.includes(v);
function whole(s:string,min:number,max:number){if(!/^\d{1,5}$/.test(s))return null;const n=Number(s);return Number.isSafeInteger(n)&&n>=min&&n<=max?n:null;}
export function workforcePlan(input:WorkforceInput){
 if(!choice(organisationTypes,input.organisation)||!choice(workforceSectors,input.sector)||!choice(fundingRoutes,input.funding))return null;
 const learners=whole(input.learners,1,10000),weeks=whole(input.weeks,1,52),hours=whole(input.hours,1,40),completion=whole(input.completion,0,100);
 if(learners===null||weeks===null||hours===null||completion===null)return null;
 const contactHours=weeks*hours,targetCompletions=Math.ceil(learners*completion/100);
 return {organisation:input.organisation,sector:input.sector,funding:input.funding,learners,weeks,hoursPerWeek:hours,contactHoursPerLearner:contactHours,plannedLearnerHours:learners*contactHours,targetCompletionPercent:completion,targetCompletions};
}
export function workforceBrief(plan:NonNullable<ReturnType<typeof workforcePlan>>){
 return ['UniPathway — workforce project planning enquiry','Organisation type: '+plan.organisation,'Sector: '+plan.sector,'Potential funding route: '+plan.funding,'Indicative learners: '+plan.learners,'Teaching weeks: '+plan.weeks,'Contact hours per week: '+plan.hoursPerWeek,'Planned learner-hours: '+plan.plannedLearnerHours,'Completion target (not actual outcomes): '+plan.targetCompletions+' / '+plan.learners,'Please review demand evidence, staffing, costs, delivery, approvals and outcome measurement.','This is a planning brief only; no funding, contract, qualification approval or employment outcome is confirmed.'].join('\n');
}
