import StudyDetails from './StudyDetails';
import {useState} from 'react';
type Lead = {
  id?: string;
  tenant_id?: string;
  source?: string | null;
  notes?: string | null;
  phone?: string | null;
};

// Unverified enquiry text is displayed only in the existing centre-scoped admissions views.
export function enquiryTitle(lead: Lead) {
  if (lead.source !== 'contact_form' || typeof lead.notes !== 'string')
    return '';
  return (
    /^Subject: Course interest - ([^\r\n]{1,180})\r?\n/
      .exec(lead.notes)?.[1]
      .trim() ?? ''
  );
}

export function tuitionQuoteLead(lead: Lead) {
  return (
    !!enquiryTitle(lead) &&
    !!(
      lead.notes?.includes(' · Quote requested · ') ||
      lead.notes?.includes('Ask for a tailored quote')
    )
  );
}
export function enquiryReference(lead: Lead) {
  return (
    /\nPrivacy notice acknowledged: yes\nReference: ([a-f0-9-]{36})$/i.exec(
      lead.notes ?? '',
    )?.[1] ?? ''
  );
}
export function FamilyEnquiry({ lead }: { lead: Lead }) {
  const [expanded,expand]=useState(false);
  const title = enquiryTitle(lead);
  if (!title) return null;
  const message = lead
    .notes!.slice(lead.notes!.indexOf('\n') + 1)
    .trim()
    .replace(/^Applicant message: /, '');
  const number = (lead.phone || '').replace(/[ ()-]/g, '');
  return (
    <details onToggle={e=>expand(e.currentTarget.open)} className="mt-2 max-w-md rounded-lg border bg-secondary/40 px-3 text-sm">
      <summary className="min-h-11 cursor-pointer py-3 font-semibold [overflow-wrap:anywhere]">
        {tuitionQuoteLead(lead) ? 'Tuition quote' : 'Course interest'} · {title}
      </summary>
      <p className="whitespace-pre-wrap pb-3 [overflow-wrap:anywhere]">
        {message}
      </p>
      {expanded && title.startsWith('Study with us · ') && lead.id && lead.tenant_id && <StudyDetails id={lead.id} tenant={lead.tenant_id}/>}
      {/^\+?\d{7,15}$/.test(number) && (
        <a
          className="inline-flex min-h-11 items-center underline"
          href={'tel:' + number}
        >
          Call {lead.phone}
        </a>
      )}
    </details>
  );
}
