import { Mail, MessageCircle } from 'lucide-react';
import { waRecruitmentUrl } from '@/lib/publicContact';

const message = [
  'I would like to teach with UniPathway.',
  'Name: ',
  'Subjects and levels: ',
  'Teaching experience: ',
  'Preferred format (online, Jhelum or hybrid): ',
  'Weekly availability (Pakistan time): ',
].join('\r\n');

export default function TutorInterest() {
  return (
    <section
      aria-label="Teaching interest"
      className="mt-5 rounded-2xl border bg-muted/60 p-4 sm:p-5"
    >
      <h3 className="text-lg font-bold">Have a question before applying?</h3>
      <p className="my-2 text-sm leading-relaxed">
        Tell us your subjects, experience, preferred format and weekly
        availability. Please leave out identity documents and attachments.
      </p>
      <div className="flex flex-wrap gap-3">
        <a
          href={
            'mailto:info@unipathway.pk?subject=Tutor%20Jobs&body=' +
            encodeURIComponent(message)
          }
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#07543e] px-4 py-3 text-center text-sm font-bold text-white hover:bg-[#063e32]"
        >
          <Mail size={18} aria-hidden="true" />
          Email my interest
        </a>
        {waRecruitmentUrl && (
          <a
            href={waRecruitmentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center gap-2 rounded-full border bg-card px-4 text-sm font-bold"
          >
            <MessageCircle size={18} aria-hidden="true" />
            WhatsApp recruitment
          </a>
        )}
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        Send your message in the app that opens, or write to{' '}
        <strong className="break-all">info@unipathway.pk</strong>. This is an
        enquiry only.
      </p>
    </section>
  );
}
