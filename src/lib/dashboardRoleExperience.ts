import type {UserRole} from '@/types/platform';
import {KNOWN_UNIPATHWAY_ROLES,activeRoleVerified} from '@/lib/roleMembership';
type Guide={heading:string;summary:string;scope:string;icons:readonly ActionIcon[]};
export type ActionIcon='video'|'book'|'calendar'|'clipboard'|'shield'|'people'|'finance'|'message'|'document'|'building'|'chart'|'briefcase'|'grid';
/** Descriptive workflow guidance, not a permission grant or live activation claim. */
export const roleDashboardGuide:Record<UserRole,Guide>={
 student:{heading:'Learn and stay on track',summary:'Open your invited lessons, resources, practical labs and career opportunities.',scope:'Your enrolled learning and released records.',icons:['video','book','clipboard','document']},
 lecturer:{heading:'Prepare, deliver and follow up',summary:'Organise your assigned teaching, resources and attendance.',scope:'Assigned modules and authorised learners; independent marking remains separate.',icons:['video','calendar','book','clipboard']},
 centre_director:{heading:'Run centre operations',summary:'Oversee admissions, learner support, staff and teaching delivery.',scope:'Your assigned centre; provider and approval gates still apply.',icons:['document','people','people','calendar']},
 superadmin:{heading:'Oversee the platform',summary:'Manage platform accounts, centres, finance and oversight across all centres.',scope:'Platform controls and explicitly authorised centre services.',icons:['building','people','shield','finance']},
 agent:{heading:'Manage your recruitment pipeline',summary:'Manage recruitment sources, assigned applications, referrals and verified financial statements.',scope:'Your allocated recruitment records and separately verified financial statements.',icons:['people','document','message']},
 admissions_admin:{heading:'Review and progress applications',summary:'Review centre applications, agent referrals, documents and enrolment.',scope:'Authorised admissions operations in your centre.',icons:['clipboard','document','message','message']},
 office_admin:{heading:'Coordinate office services',summary:'Review approved capabilities and open assigned administrative tools.',scope:'Only individually authorised office functions.',icons:['shield','message','message']},
 hr_officer:{heading:'Review tutor applications',summary:'Check new applications and follow up with candidates.',scope:'Approved HR capabilities; confidential records remain restricted.',icons:['people','message','message']},
 secretary:{heading:'Coordinate centre administration',summary:'Review approved tasks, scheduling and communication tools.',scope:'Assigned administrative capabilities only.',icons:['shield','message','message']},
 security_officer:{heading:'Keep centre operations safe',summary:'Review visitors, emergency procedures, occupancy and authorised CCTV.',scope:'Physical security records and approved camera access.',icons:['people','shield','building','video']},
 assessor:{heading:'Complete independent marking',summary:'Open your allocated assessment queue and record decisions.',scope:'Assigned submissions only; release approval remains separate.',icons:['clipboard','message','document']},
 programme_leader:{heading:'Lead academic delivery',summary:'Review assessment approvals, curriculum, staffing and scheduling.',scope:'Authorised academic oversight; independent review gates apply.',icons:['clipboard','book','people','calendar']},
 iqa_officer:{heading:'Review quality and evidence',summary:'Inspect sampling, assessment decisions, appeals and audit records.',scope:'Allocated internal quality assurance workflows.',icons:['clipboard','shield','document','document']},
 awarding_body_eqa:{heading:'Review external quality access',summary:'Check authorised evidence access and activity history.',scope:'Only separately granted evidence; no implied centre-wide access.',icons:['shield','document','grid']},
 welfare_officer:{heading:'Support learner wellbeing',summary:'Review authorised support requests and confidential welfare services.',scope:'Assigned welfare access; avoid unnecessary disclosure.',icons:['people','shield','message','message']},
 exams_officer:{heading:'Prepare examination operations',summary:'Review examination plans, candidate allocations and incidents.',scope:'Authorised exam functions; results and entry checks may require activation.',icons:['clipboard','people','calendar','shield']},
 finance_officer:{heading:'Reconcile centre finances',summary:'Review invoices, payments, sponsor funding and reports.',scope:'Financial records; no academic approval authority.',icons:['finance','finance','document','chart']},
 marketing_officer:{heading:'Manage recruitment insight',summary:'Review authorised lead trends and communications.',scope:'Centre-scoped marketing data and approved contact permissions.',icons:['chart','message','message']},
 parent_guardian:{heading:'Follow shared learner progress',summary:'Review learning, attendance and progress shared with your account.',scope:'Only separately authorised linked learner records.',icons:['book','calendar','chart','message']},
 university_partner:{heading:'Coordinate university progression',summary:'Open partner referral, application and offer services.',scope:'Approved institutional partner access; live data depends on activation.',icons:['people','document','clipboard','finance']},
 employer_partner:{heading:'Coordinate employment opportunities',summary:'Review your organisation’s jobs, candidates and internships.',scope:'Verified organisation membership and authorised applicants.',icons:['briefcase','people','briefcase','message']},
};
export function otherWorkspaceRoles(user:{role:UserRole;roles:readonly UserRole[]}|null|undefined):UserRole[]{
 if(!user||!activeRoleVerified(user)||!KNOWN_UNIPATHWAY_ROLES.includes(user.role))return [];
 return [...new Set(user.roles)].filter(role=>role!==user.role&&KNOWN_UNIPATHWAY_ROLES.includes(role));
}

/** Specialist action icons are separate from the everyday dashboard contract. */
export const moreDashboardIcons:Partial<Record<UserRole,readonly ActionIcon[]>>={
 superadmin:['shield'],
 student:['grid','message','chart','briefcase'],
 lecturer:['grid','video','book','clipboard'],
 centre_director:['grid','briefcase','video','shield'],
 agent:['building','clipboard','finance'],
 finance_officer:['finance'],
};
