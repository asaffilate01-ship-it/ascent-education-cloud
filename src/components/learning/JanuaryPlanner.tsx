import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { db } from '@/lib/db';
import {
  lessonChecks,
  alternatives,
  candidatesFor,
  changeOf,
  days,
  describe,
  endTime,
  occupancy,
  preview,
  rooms,
  tutorLoad,
  verifyEvidence,
  weeks,
  type Plan,
  type Change,
  type Evidence,
} from '@/lib/learning/januaryPlanner';
import type { Proposal } from '@/lib/learning/intakeReview';
import type { Coverage } from '@/lib/learning/intakeCoverage';
import DeliveryRehearsal from './DeliveryRehearsal';

type Props = Omit<Plan, 'evidence'> & {
  director: boolean;
  visibleIds: string[];
  coverage: Map<string, Coverage>;
};
const input = 'mt-1 block w-full min-w-0 min-h-11 rounded-lg border bg-background px-2 text-base';
const format = (d: string) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    weekday: 'short',
  }).format(new Date(d));
const tabs = ['Session', 'Staffing', 'Academic review', 'Rehearse', 'History'] as const;
type Tab = (typeof tabs)[number];
type EventDraft = {
  kind: 'move' | 'availability' | 'withdraw' | 'rehearsal' | 'academic';
  [key: string]: unknown;
};
type Move = { from: Proposal; to: Proposal; reason: string };

export default function JanuaryPlanner(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-w-0 space-y-3">
      <Button type="button" variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Hide weekly planner' : 'Open weekly planner'}
      </Button>
      {open && <Workspace {...props} />}
    </div>
  );
}
function Workspace({ tenant, rows, units, slots, director, visibleIds, coverage }: Props) {
  const [moves, setMoves] = useState<Move[]>([]);
  const [evidence, setEvidence] = useState<Evidence>();
  const [tab, setTab] = useState<Tab>('Session');
  const [selected, select] = useState(visibleIds[0]);
  const [edit, setEdit] = useState<Change>(() => changeOf(rows.find((r) => r.module_id === selected)!));
  const [week, setWeek] = useState(() => weeks.findIndex((w) => w.includes(edit.date)));
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const editor = useRef<HTMLHeadingElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const dragging = useRef<string>();
  function jump() {
    editor.current?.focus({ preventScroll: true });
    editor.current?.scrollIntoView({ block: 'center' });
  }
  const plan: Plan = {
    tenant,
    units,
    slots,
    evidence,
    rows: rows.map((r) => [...moves].reverse().find((m) => m.from.module_id === r.module_id)?.to ?? r),
  };
  const visible = plan.rows.filter((r) => visibleIds.includes(r.module_id));
  const row = visible.find((r) => r.module_id === selected)!;
  const current = changeOf(row);
  const proposed = preview(
    plan,
    rows.find((r) => r.module_id === selected)!,
    edit,
  );
  const changed = describe(edit) !== describe(current);
  const valid = !!proposed.proposal && !proposed.reasons.length;
  const structure = lessonChecks(row);
  const pendingReview = visible.filter(
    (v) =>
      !evidence?.history.some((h) => h.current && h.kind === 'academic' && h.module === v.module_id),
  );
  const record = evidence?.modules.find((m) => m.module === selected);
  const linked = units.find((u) => u.id === selected)?.lecturer_id;
  const tutor = linked && evidence?.staff.find((s) => s.id === linked);
  const target = proposed.proposal ?? row;
  const load = linked ? tutorLoad(plan, target, linked) : null;
  const suggestions = tab === 'Staffing' && proposed.proposal ? candidatesFor(plan, target) : [];
  const canRecord = director && !!evidence && !busy && reason.trim().length >= 4;
  function choose(p: Proposal, d = p.proposed_on) {
    if (pending.current) return;
    select(p.module_id);
    setEdit({ ...changeOf(p), date: d });
    setWeek(weeks.findIndex((w) => w.includes(d)));
    setTab('Session');
    setReason('');
    setMessage(d === p.proposed_on ? '' : 'Check the new day and time before applying the change.');
  }
  function changeWeek(index: number) {
    const first = visible.find((r) => weeks[index].includes(r.proposed_on));
    if (first) choose(first);
    else {
      setWeek(index);
      setMessage('This week has no drafts in the current school. You can move the selected draft here.');
    }
  }
  function apply() {
    if (!valid || !changed || !proposed.proposal || reason.trim().length < 4) return;
    setMoves([...moves, { from: row, to: proposed.proposal, reason: reason.trim() }]);
    setWeek(weeks.findIndex((w) => w.includes(edit.date)));
    setMessage('Moved in this rehearsal only. The source timetable is unchanged.');
  }
  async function journal(action?: EventDraft, reference = reason) {
    if (!director || pending.current || (action && (!evidence || reference.trim().length < 4))) return;
    pending.current = true;
    setBusy(true);
    setMessage('');
    try {
      const request = crypto.randomUUID();
      const event = action
        ? {
            ...action,
            reason: reference.trim(),
            module: selected,
            version: evidence!.version,
            source: evidence!.source,
            request,
          }
        : null;
      const r = await db.rpc('uni_january_plan', { p_centre: tenant, p_event: event });
      if (r.error) throw Error();
      const fresh = verifyEvidence(r.data, plan);
      if (
        event &&
        !fresh.history.some(
          (h) =>
            h.request === request &&
            h.module === selected &&
            h.kind === action!.kind &&
            h.revision === event.version + 1 &&
            h.current,
        )
      )
        throw Error();
      setEvidence(fresh);
      setReason('');
      setMessage(
        action
          ? 'Private record confirmed. Approval and booking remain pending.'
          : 'Centre evidence loaded. Check every proposal before use.',
      );
    } catch {
      setEvidence(undefined);
      setMessage(
        action
          ? 'Record unconfirmed. Reload evidence and check history before trying again.'
          : 'Shared records unavailable. Check director MFA and the planning service. Local rehearsal remains available.',
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <section
      className="min-w-0 space-y-4 rounded-xl border p-3 text-sm [overflow-wrap:anywhere] sm:p-5"
      aria-label="January weekly planner"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-primary">January 2027 · Pakistan time</p>
          <h3 className="text-xl font-bold">Weekly rehearsal</h3>
        </div>
        {director && (
          <Button type="button" variant="outline" disabled={busy} onClick={() => void journal()}>
            {busy ? 'Checking…' : evidence ? 'Reload evidence' : 'Load centre evidence'}
          </Button>
        )}
      </div>
      <p>
        Drag a session to a day, or select it and edit the date. Changes stay here until you close or
        refresh the planner. The drafts below keep their original times. Logged notes remain in centre
        history.
      </p>
      <p className="rounded-lg bg-muted p-3">
        {evidence
          ? 'Director evidence loaded. Suggestions need independent checks.'
          : 'Using visible proposals and recurring slots only. Staff evidence and one-off teaching commitments are unavailable.'}{' '}
        No assignments, bookings or approvals are made here.
      </p>
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        <div
          ref={board}
          className="scroll-mt-24 flex flex-wrap gap-2"
          role="group"
          aria-label="Choose teaching week"
        >
          {weeks.map((w, i) => (
            <Button
              key={w[0]}
              type="button"
              variant={i === week ? 'default' : 'outline'}
              aria-pressed={i === week}
              onClick={() => changeWeek(i)}
            >
              {Number(w[0].slice(-2))}–{Number(w[5].slice(-2))} Jan
            </Button>
          ))}
        </div>
        <button type="button" className="min-h-11 font-semibold text-primary underline" onClick={jump}>
          Go to {row.module_code} planning tools
        </button>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {weeks[week].map((d) => {
            const sessions = visible
              .filter((p) => p.proposed_on === d)
              .sort((a, b) => a.start_time.localeCompare(b.start_time));
            return (
              <div
                key={d}
                role="group"
                aria-label={'Teaching day ' + d}
                className="min-w-0 space-y-2 rounded-xl bg-muted/60 p-2"
                onDragOver={(e) => {
                  if (dragging.current) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const p = visible.find((r) => r.module_id === dragging.current);
                  dragging.current = undefined;
                  if (p && !busy) {
                    choose(p, d);
                    jump();
                  }
                }}
              >
                <h4 className="px-1 font-bold">{format(d)}</h4>
                {sessions.map((p) => {
                  const flags = occupancy(plan, p);
                  return (
                    <button
                      type="button"
                      key={p.module_id}
                      draggable
                      aria-pressed={p.module_id === selected}
                      onDragStart={(e) => {
                        dragging.current = p.module_id;
                        e.dataTransfer.setData('text/plain', 'January draft');
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => {
                        dragging.current = undefined;
                      }}
                      onClick={() => {
                        choose(p);
                        jump();
                      }}
                      className="block min-h-11 w-full rounded-lg border bg-background p-3 text-left aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary"
                    >
                      <span className="block font-semibold tabular-nums">
                        {p.start_time.slice(0, 5)} · {p.room}
                      </span>
                      <span>
                        {p.module_code} · {p.module_title}
                      </span>
                      {flags.length > 0 && (
                        <span className="block font-semibold text-destructive">
                          {flags.join(' + ')} conflict
                        </span>
                      )}
                    </button>
                  );
                })}
                {!sessions.length && (
                  <button
                    type="button"
                    className="min-h-11 w-full rounded-lg border border-dashed text-primary"
                    onClick={() => {
                      setEdit({ ...edit, date: d });
                      setTab('Session');
                      jump();
                    }}
                  >
                    Try {row.module_code} here
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 ref={editor} tabIndex={-1} className="text-base font-bold">
            {row.module_code} · {row.module_title}
          </h4>
          <Button
            type="button"
            variant="outline"
            disabled={!moves.length}
            onClick={() => {
              const last = moves[moves.length - 1];
              setMoves(moves.slice(0, -1));
              choose(last.from);
            }}
          >
            Undo last move ({moves.length})
          </Button>
        </div>
        <p>
          {describe(current)} · {row.capacity} seats
        </p>
        <button
          type="button"
          className="min-h-11 font-semibold text-primary underline"
          onClick={() => board.current?.scrollIntoView()}
        >
          Back to week
        </button>
        <div role="group" aria-label="Planning tools" className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <Button
              key={t}
              type="button"
              aria-pressed={tab === t}
              variant={tab === t ? 'default' : 'outline'}
              onClick={() => {
                if (t !== tab) {
                  setTab(t);
                  setMessage('');
                  setReason('');
                }
              }}
            >
              {t}
            </Button>
          ))}
        </div>
        {tab !== 'History' && tab !== 'Rehearse' && (
          <label className="block">
            Reason or evidence reference (4–160 characters)
            <input
              className={input}
              value={reason}
              maxLength={160}
              onChange={(e) => setReason(e.target.value)}
              placeholder="No personal details"
            />
          </label>
        )}
        {tab === 'Session' && (
          <>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="min-w-0">
                Teaching date
                <select
                  className={input}
                  value={edit.date}
                  onChange={(e) => setEdit({ ...edit, date: e.target.value })}
                >
                  {days.map((d) => (
                    <option key={d} value={d}>
                      {format(d)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="min-w-0">
                Start time (PKT)
                <input
                  className={input}
                  type="time"
                  min="08:00"
                  max="19:30"
                  value={edit.start}
                  onChange={(e) => setEdit({ ...edit, start: e.target.value })}
                />
              </label>
              <label className="min-w-0">
                Teaching room
                <select
                  className={input}
                  value={edit.room}
                  onChange={(e) => setEdit({ ...edit, room: e.target.value })}
                >
                  {rooms.map((r) => (
                    <option
                      key={r.code}
                      disabled={r.capacity < rows.find((p) => p.module_id === selected)!.capacity}
                      value={r.code}
                    >
                      {r.code} · {r.capacity} seats
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p role="status">
              {valid
                ? '90 minutes · Ends ' +
                  endTime(edit.start) +
                  ' PKT. No overlap in checked records. Confirm availability separately.'
                : proposed.reasons.join(' · ') +
                  (proposed.proposal ? ' conflict. Choose another time or room.' : '')}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={!valid || !changed || reason.trim().length < 4}
                onClick={apply}
              >
                Apply to rehearsal
              </Button>
              {evidence && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={
                    !canRecord || !valid || changed || !moves.some((m) => m.from.module_id === selected)
                  }
                  onClick={() => void journal({ kind: 'move', ...current })}
                >
                  Log proposed time
                </Button>
              )}
            </div>
            <h5 className="font-semibold">Other rooms and times on {format(edit.date)}</h5>
            <div className="flex flex-wrap gap-2">
              {alternatives(
                plan,
                rows.find((p) => p.module_id === selected)!,
                edit,
              ).map((c) => (
                <Button type="button" key={describe(c)} variant="outline" onClick={() => setEdit(c)}>
                  {c.start} · {c.room}
                </Button>
              ))}
            </div>
          </>
        )}
        {tab === 'Staffing' && (
          <>
            <p>
              Checking {describe(changeOf(target))}. Weekly hours include this session, visible drafts
              and existing commitments. Overlapping entries are counted separately.
            </p>
            <p>
              {linked
                ? 'Linked tutor' +
                  (tutor ? ' · ' + tutor.name : '') +
                  ' · ' +
                  load!.hours.toFixed(1) +
                  ' hours including this draft'
                : 'No tutor assigned'}
            </p>
            {record && (
              <p>
                {record.decision ? 'Module eligibility recorded' : 'Module eligibility pending'} ·{' '}
                {tutor && tutor.validUntil && tutor.validUntil >= target.proposed_on
                  ? 'Credential evidence on file'
                  : 'Credential evidence pending'}{' '}
                · {load?.available ? 'Inside recorded availability' : 'Availability unconfirmed'}
              </p>
            )}
            <h5 className="font-semibold">Tutors to review</h5>
            {!suggestions.length ? (
              <p>
                No supported suggestion. Check module eligibility, current teaching review, credentials,
                availability and hours. Private outlines cannot receive assignments.
              </p>
            ) : (
              suggestions.map((t) => (
                <p key={t.id}>
                  {t.name} · {t.hours.toFixed(1)} of {t.limit} hours{' '}
                  {linked === t.id ? '· Already linked' : ''}
                </p>
              ))
            )}
            {evidence && evidence.staff.length > 0 && (
              <Availability
                key={selected + target.proposed_on + evidence.version}
                evidence={evidence}
                date={target.proposed_on}
                save={journal}
                enabled={canRecord}
              />
            )}
            {director && (
              <Link
                className="inline-flex min-h-11 items-center font-semibold text-primary underline"
                to="/director/staff-access"
              >
                Review staff access
              </Link>
            )}
          </>
        )}
        {tab === 'Academic review' && (
          <>
            {evidence && (
              <div className="rounded-lg bg-muted p-3">
                <p>
                  {pendingReview.length} of {visible.length} visible drafts have no current review note.
                  Notes do not count as approval.
                </p>
                <label className="block">
                  Review another draft
                  <select
                    value={selected}
                    className={input}
                    onChange={(e) => {
                      const next = visible.find((p) => p.module_id === e.target.value);
                      if (next) {
                        choose(next);
                        setTab('Academic review');
                      }
                    }}
                  >
                    {visible.map((p) => (
                      <option key={p.module_id} value={p.module_id}>
                        {p.module_code} · {p.module_title} ·{' '}
                        {pendingReview.includes(p) ? 'No note' : 'Note recorded'}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            <p>
              {coverage.get(selected)?.published ?? 0} published lessons ·{' '}
              {record
                ? (record.spec ? 'Specification reviewed' : 'Specification pending') +
                  ' · ' +
                  (record.curriculum ? 'Programme approval on file' : 'Curriculum approval pending')
                : 'Load director evidence for specification and curriculum status.'}
            </p>
            <p>
              {structure.minutes} minutes in section headings ·{' '}
              {structure.missing.length
                ? 'Check ' + structure.missing.join(', ')
                : 'Practice, tutor guidance and exit check present'}
              .{' '}
              {record?.rights
                ? 'A rights record covers January for this module. Check each lesson resource separately.'
                : 'Material rights need verification.'}
            </p>
            <p>
              Check awarding-body permission for this centre, unit mapping, material rights, assessment
              criteria and tutor keys. A reviewed specification alone does not authorise delivery.
            </p>
            <details>
              <summary className="min-h-11 cursor-pointer font-semibold">
                Read {row.lesson_sections.length} lesson sections
              </summary>
              {row.lesson_sections.map((s, i) => (
                <article key={i} className="mb-3">
                  <h5 className="font-semibold">{s.label}</h5>
                  <p className="whitespace-pre-wrap">{s.text}</p>
                </article>
              ))}
            </details>
            <div className="flex flex-wrap gap-3">
              <Link
                className="inline-flex min-h-11 items-center font-semibold text-primary underline"
                to={
                  (director ? '/director' : '/programme') +
                  '/course-content?' +
                  new URLSearchParams({ programme: row.programme_id, proposal: selected })
                }
              >
                Open course creator
              </Link>
              <Link
                className="inline-flex min-h-11 items-center font-semibold text-primary underline"
                to={
                  (director ? '/director' : '/programme') +
                  '/specifications?candidate=' +
                  encodeURIComponent(row.programme_code)
                }
              >
                Check specifications
              </Link>
            </div>
            {evidence && (
              <div className="flex flex-wrap gap-2">
                {['Changes requested', 'Independent review requested'].map((result) => (
                  <Button
                    type="button"
                    key={result}
                    variant="outline"
                    disabled={!canRecord}
                    onClick={() => void journal({ kind: 'academic', result })}
                  >
                    Log · {result}
                  </Button>
                ))}
              </div>
            )}
            <p>Review notes do not publish lessons, send messages or grant approval.</p>
          </>
        )}
        {tab === 'Rehearse' && (
          <DeliveryRehearsal
            key={selected}
            record={
              evidence
                ? (result, reference) => void journal({ kind: 'rehearsal', result }, reference)
                : undefined
            }
          />
        )}
        {tab === 'History' && (
          <>
            <h5 className="font-semibold">Local moves · this session</h5>
            {!moves.length && <p>No rehearsal moves yet.</p>}
            {moves.map(({ from, to, reason }, i) => (
              <p key={i}>
                {from.module_code} · {describe(changeOf(from))} → {describe(changeOf(to))} · {reason}
              </p>
            ))}
            <h5 className="font-semibold">Centre history · {row.module_code}</h5>
            {evidence?.decisions
              .filter((d) => d.module === selected)
              .map((d) => (
                <p key={d.type + d.reference}>
                  {d.type} · {d.status} · {d.at} · Record {d.reference} · Reviewer {d.actor}
                </p>
              ))}
            <p>
              {record?.curriculum && record.eventAt
                ? 'Recorded programme approval · ' + record.eventAt
                : 'No verified programme approval loaded.'}
            </p>
            {!evidence ? (
              <p>Shared history requires verified director access.</p>
            ) : (
              <History data={evidence} moduleId={selected} />
            )}
          </>
        )}
      </fieldset>
      {message && (
        <p role="status" className="rounded-lg border p-3">
          {message}
        </p>
      )}
    </section>
  );
}
function History({ data, moduleId }: { data: Evidence; moduleId: string }) {
  const items = data.history.filter((x) => x.module === moduleId);
  return items.length ? (
    <ol className="space-y-3">
      {items.map((x) => (
        <li key={x.request} className="rounded-lg border p-3">
          <p className="font-semibold">
            #{x.revision} · {x.kind} · {x.detail}
          </p>
          <p>{x.reason}</p>
          <p>
            {new Date(x.at).toLocaleString('en-GB', { timeZone: 'Asia/Karachi' })} PKT · Staff reference{' '}
            {x.actor}
          </p>
          {!x.current && <p>Source changed since this record.</p>}
        </li>
      ))}
    </ol>
  ) : (
    <p>No planning records for this module.</p>
  );
}
function Availability({
  evidence,
  date,
  enabled,
  save,
}: {
  evidence: Evidence;
  date: string;
  enabled: boolean;
  save: (e: EventDraft) => void;
}) {
  const [id, setId] = useState(evidence.staff[0].id);
  const [start, setStart] = useState('08:00'),
    [end, setEnd] = useState('17:00'),
    [limit, setLimit] = useState('');
  const current = evidence.windows.find((w) => w.date === date && w.tutor === id);
  return (
    <div className="space-y-3 rounded-lg bg-muted/60 p-3">
      <h5 className="font-bold">Planning availability · {format(date)}</h5>
      <label className="block">
        Lecturer
        <select
          className={input}
          value={id}
          onChange={(e) => {
            setId(e.target.value);
            setLimit('');
          }}
        >
          {evidence.staff.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <p>
        {current
          ? current.start + '–' + current.end + ' PKT · ' + current.limit + ' hours per week'
          : 'No window on file for this day.'}{' '}
        Use a confirmed reference above. The lowest weekly limit applies.
      </p>
      <div className="grid gap-3 md:grid-cols-3">
        <label className="min-w-0">
          Available from
          <input
            className={input}
            type="time"
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <label className="min-w-0">
          Available until
          <input className={input} type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
        <label className="min-w-0">
          Weekly limit in hours
          <input
            className={input}
            type="number"
            min={2}
            max={78}
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={
            !enabled ||
            start < '08:00' ||
            start > '19:30' ||
            end > '21:00' ||
            end < endTime(start) ||
            !Number.isInteger(+limit) ||
            +limit < 2 ||
            +limit > 78
          }
          onClick={() => save({ kind: 'availability', tutor: id, date, start, end, limit: +limit })}
        >
          {current ? 'Replace planning window' : 'Record planning window'}
        </Button>
        {current && (
          <Button
            type="button"
            variant="outline"
            disabled={!enabled}
            onClick={() => save({ kind: 'withdraw', date, tutor: id })}
          >
            Withdraw window
          </Button>
        )}
      </div>
    </div>
  );
}
