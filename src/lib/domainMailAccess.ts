/** UI eligibility only; archive RPCs still enforce approval, MFA and reader pins. */
export function canRequestDomainMail(user?: {
  id: string;
  tenantId?: string;
  email?: string;
  role: string;
  roles?: readonly string[];
} | null): boolean {
  if (!user?.id || !user.tenantId || !user.roles?.includes(user.role)) return false;
  // Department delegates may use a different sign-in address. Their assignment
  // is checked by uni_department_mail, not inferred from a role here.
  return ['admissions_admin', 'hr_officer'].includes(user.role) ||
    /^[^\s@]+@unipathway\.pk$/i.test(user.email?.trim() || '');
}