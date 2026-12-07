import {admissionsPath} from './admissionsNavigation';
import {governanceId} from './agentGovernanceSnapshot';
/** Only a returned accepted referral with a valid linked application can open the
 * protected admissions desk. Its RLS and verified-centre selection remain authoritative. */
export function agentReferralReviewPath(role:string,referral:{state:string;application_id:unknown}):string|null{
 if(!['centre_director','admissions_admin'].includes(role)||referral.state!=='accepted'||!governanceId(referral.application_id))return null;
 return admissionsPath('/admissions/documents','source=agent',referral.application_id);
}
