/**
 * Read-only navigation into existing role-guarded workspaces. This is not an
 * entitlement check; each destination still enforces its existing role, MFA,
 * tenant and server-side rules. Do not add a destination merely because it
 * exists in App.tsx: check the destination's internal role checks too.
 */
type WorkspaceLink={label:string;path:string};
const link=(label:string,path:string):WorkspaceLink=>({label,path});
export function launchWorkspaceLinks(stream:string,role:unknown):readonly WorkspaceLink[]{
 if(role!=='centre_director'&&role!=='superadmin')return [];
 const director=role==='centre_director';
 const base=director?'/director':'/landlord';
 switch(stream){
  case 'privacy':return [link('Staff access review',base+'/staff-access')];
  case 'payments':return [link('Centre finance',base+'/finance')];
  case 'education':return [link('Communications and mailboxes','/communications')];
  case 'careers':return director?[link('Admissions desk','/director/admissions'),link('Education partnerships','/director/education-partnerships')]:[link('Education partnerships','/landlord/education-partnerships')];
  case 'campus':return [link('Centre compliance evidence',base+'/compliance'),link('Partner and staff qualifications',base+'/education-partnerships'),...(director?[link('Recruitment evidence','/office/recruitment-evidence'),link('Classroom devices','/director/classroom-devices')]:[link('Centre directory','/landlord/centres')])];
  case 'labs':return [link('Course content register',base+'/course-content'),...(director?[link('Managed lab operations','/director/managed-labs'),link('Teaching syllabus planner','/director/syllabuses')]:[])];
  case 'academy':return [link('Marketing workspace','/marketing'),link('Communications and mailboxes','/communications')];
  case 'acceptance':return [link('January planning review',director?'/admissions/trial-requests':'/landlord/january'),...(director?[link('Case files and tasks','/case-files')]:[])];
  default:return [];
 }
}
