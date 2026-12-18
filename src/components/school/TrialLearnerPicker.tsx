import { useEffect, useId, useRef, useState } from 'react';
import { db } from '@/lib/db';
import { Button } from '@/components/ui/button';
import { validTrialLearners, type TrialLearner } from '@/lib/schoolTrialReview';

/** Mount within a keyed auth and centre scope. Never automatically choose a child. */
export default function TrialLearnerPicker({ selected, onSelect, disabled = false }: {
  selected: string; onSelect: (value: string) => void; disabled?: boolean;
}) {
  const [learners, setLearners] = useState<TrialLearner[]>([]);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const selectId = useId();
  useEffect(()=>()=>{ generation.current++; },[]);
  async function load() {
    if (busy || disabled) return;
    const request = ++generation.current;
    onSelect('');
    setLearners([]);
    setBusy(true);
    setStatus('Checking permitted learners…');
    try {
      const {data,error}=await db.rpc('school_trial_v2_learners');
      if(error||!validTrialLearners(data)) throw Error();
      if(request!==generation.current)return;
      setLearners(data);
      setStatus(data.length ? 'Choose one learner. Each child needs their own reservation.' :
        'No permitted learner found. Ask admissions to verify your family link and trial permission.');
    } catch {
      if(request===generation.current)setStatus('Learner access could not be verified. Contact admissions.');
    } finally {
      if(request===generation.current)setBusy(false);
    }
  }
  return <div className="space-y-2">
    <Button variant="outline" type="button" disabled={busy||disabled} onClick={()=>void load()}>Check permitted learners</Button>
    <p role="status">{status}</p>
    {learners.length>0&&<div>
      <label htmlFor={selectId} className="block font-medium">Learner for this trial</label>
      <select id={selectId} className="min-h-11 w-full rounded-lg border bg-background p-2" disabled={disabled||busy}
        value={selected} onChange={e=>onSelect(e.target.value)}>
        <option value="">Choose a learner</option>
        {learners.map(l=><option key={l.id} value={l.id}>{l.label} · {l.id.slice(-8)}</option>)}
      </select>
    </div>}
  </div>;
}
