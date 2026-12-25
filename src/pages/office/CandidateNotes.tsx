import { useState, useRef } from "react";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
const reviewFields = [
 'Identity and consent', 'Award issuer, level and validity', 'References and safeguarding',
 'Teaching sample and subject suitability', 'Centre membership and MFA',
 'Availability and timetable conflicts', 'Independent second review',
];
const outcomes = ['Pending','Request clarification','Evidence received for review','Escalate discrepancy'];
type Note = { id: string; body: string; created: string };
export default function CandidateNotes({
  candidate,
  tenant,
  form,
}: {
  form?: Record<string,string|string[]>;
  candidate: string;
  tenant: string;
}) {
  const [notes, set] = useState<Note[]>(),
    [body, edit] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState(false);
  const fields = [['cv','CV'],['education','Education'],['certificates','Teaching credentials'],['professional','Professional qualifications'],['checks','Checks declaration'],['slots','Availability']];
  const missing = fields.filter(([key])=>{
    const value=form?.[key];
    return Array.isArray(value)?!value.length:!value?.trim();
  }).map(([,label])=>label);
  const [answers,answer]=useState<Record<string,string>>({});
  const [next,choose]=useState('Request outstanding evidence');
  const checklist = [
    'Verification pending. Application responses are self-reported.',
    missing.length?'Clarify missing responses — '+missing.join(', '):'Review all supplied responses against independent records.',
    ...reviewFields.map(field=>field+' — '+(answers[field]||'Pending')),
    'Next action — '+next,
    'No appointment, access or allocation authorised by this note.',
  ].join('\n');
  const lock = useRef(false);
  async function read(save = false) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    fail(false);
    try {
      const { data, error } = await db.rpc("january_tutor_notes", {
        p_id: candidate,
        p_body: save ? body.trim() : null,
      });
      if (
        error ||
        data?.tenant !== tenant ||
        data.candidate !== candidate ||
        !Array.isArray(data.notes)
      )
        throw Error();
      set(data.notes);
      if (save) {edit("");answer({});choose("Request outstanding evidence");}
    } catch {
      set(undefined);
      fail(true);
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  return (
    <section className="space-y-3 rounded-xl border p-4">
      <h3 className="font-bold">Private recruitment notes</h3>
      {form&&<div className="space-y-2 rounded-lg bg-muted p-3 text-sm">
        <h4 className="font-semibold">Tutor verification preparation</h4>
        <p>{fields.length-missing.length} of {fields.length} application fields have responses. Responses alone cannot verify credentials.</p>
        {missing.length>0&&<p>Clarify with the applicant — {missing.join(', ')}.</p>}
        <p>Use a private evidence reference. Keep document numbers and copies out of interview notes. A saved note grants no staff role or teaching permission.</p>
      </div>}
      {error && (
        <p role="alert">Could not verify notes. Reload before resubmitting.</p>
      )}
      {!notes ? (
        <Button disabled={busy} variant="outline" onClick={() => void read()}>
          Load notes
        </Button>
      ) : (
        <>
          {form&&<details className="rounded-lg border p-3">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">Record verification progress</summary>
          <fieldset disabled={busy||!!body.trim()} className="grid min-w-0 gap-3 sm:grid-cols-2">
          {reviewFields.map(field=><label key={field} className="min-w-0 text-sm">{field}
          <select className="block min-h-11 w-full rounded-lg border bg-background px-2" value={answers[field]||'Pending'} onChange={e=>answer({...answers,[field]:e.target.value})}>
          {outcomes.map(option=><option key={option}>{option}</option>)}</select></label>)}
          <label className="min-w-0 text-sm">Next review action
          <select className="block min-h-11 w-full rounded-lg border bg-background px-2" value={next} onChange={e=>choose(e.target.value)}>
          {['Request outstanding evidence','Check issuer records','Arrange a teaching sample','Review safeguarding concerns','Request independent review','Recheck proposed hours'].map(option=><option key={option}>{option}</option>)}</select></label>
          </fieldset>
          <p className="my-2 text-sm">Prepare a note to include these selections. Review the text before saving. Clear the draft to change the selections.</p>
          </details>}
          {form&&<Button type="button" variant="outline" disabled={busy||!!body.trim()} onClick={()=>edit(checklist)}>Prepare verification note</Button>}
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              void read(true);
            }}
          >
            <label>
              Interview or matching observations
              <textarea
                className="mt-2 block w-full rounded-lg border bg-background p-3"
                rows={body.includes("Verification pending")?10:3}
                maxLength={1500}
                required
                value={body}
                disabled={busy}
                onChange={(e) => edit(e.target.value)}
              />
            </label>
            <p className="text-sm">
              Visible to authorised HR staff and centre directors. Keep notes
              job-related and omit identity documents.
            </p>
            <Button disabled={busy || !body.trim()}>Save note</Button>
          </form>
          <div aria-live="polite">
            {notes.length ? "Latest notes (up to 50)" : "No notes yet."}
            {notes.map((n) => (
              <article
                key={n.id}
                className="mt-2 whitespace-pre-wrap border-t pt-2"
              >
                <time className="block text-sm">
                  {new Date(n.created).toLocaleString("en-GB")}
                </time>
                {n.body}
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
