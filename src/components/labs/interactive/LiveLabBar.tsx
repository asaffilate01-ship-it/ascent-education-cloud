import { useState } from 'react';
import { Hand, LogOut, Radio, School, Wifi } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { useLiveLab } from '@/lib/labs/labApi';

type Live = ReturnType<typeof useLiveLab>;

export default function LiveLabBar({ live, label }: { live: Live; label: string }) {
  const [code, setCode] = useState(() => new URLSearchParams(window.location.search).get('code')?.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || '');
  const [location, setLocation] = useState<'in_class' | 'remote'>(()=>new URLSearchParams(window.location.search).get('location')==='in_class'?'in_class':'remote');
  const [busy, setBusy] = useState(false);


  if (live.session) {
    const ended = live.session.status === 'ended';
    return (
      <section aria-label="Live class session" className="mb-5 rounded-xl border border-primary/40 bg-primary/5 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Radio className="size-5 text-primary" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">{ended ? 'Session ended' : 'Live with your teacher'}</p>
            <p className="font-semibold">{live.session.title}</p>
            {ended && <p className="text-sm text-muted-foreground">Your teacher has ended this session. Your saved work stays in your history.</p>}
          </div>
          {!ended && <HelpRequest key={live.session.id} live={live}/>}
          <Button variant="ghost" className="min-h-11" onClick={live.leave}><LogOut className="mr-2 size-4" />Leave</Button>
        </div>
        {live.error && <p role="status" className="mt-2 text-sm text-muted-foreground">{live.error}</p>}
      </section>
    );
  }

  return (
    <section aria-label="Join a live class" className="mb-5 rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
      <h2 className="font-semibold">Join your teacher’s live {label}</h2>
      <p className="mt-1 text-sm text-muted-foreground">Enter the 6-character code on the board or in your class message. It works the same in the classroom or at home. You can also practise on your own below without a code.</p>
      <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={async e => { e.preventDefault(); if (!/^[A-Z0-9]{6}$/.test(code) || busy) return; setBusy(true); try { await live.join(code, location); } finally { setBusy(false); } }}>
        <label className="min-w-0 text-sm font-medium">Class code
          <Input disabled={busy} value={code} onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))} placeholder="e.g. K7M2QP" autoComplete="off" inputMode="text"
            className="mt-1 h-12 w-40 max-w-full rounded-xl font-mono text-lg tracking-widest" aria-describedby="join-help" />
        </label>
        <fieldset disabled={busy} className="flex min-w-0 flex-wrap gap-2" aria-label="Where are you joining from?">
          {([['in_class', 'In class', School], ['remote', 'From home', Wifi]] as const).map(([value, text, Icon]) => (
            <Button key={value} type="button" variant={location === value ? 'default' : 'outline'} aria-pressed={location === value} className="min-h-11" onClick={() => setLocation(value)}>
              <Icon className="mr-2 size-4" />{text}
            </Button>
          ))}
        </fieldset>
        <Button type="submit" className="min-h-11" disabled={!/^[A-Z0-9]{6}$/.test(code) || busy}>{busy ? 'Joining…' : 'Join session'}</Button>
      </form>
      <p id="join-help" className="sr-only">Codes have six letters or numbers.</p>
      {live.error && <p role="alert" className="mt-2 text-sm text-destructive">{live.error}</p>}
    </section>
  );
}

function HelpRequest({live}:{live:Live}){
  const [hand,setHand]=useState(live.hand);
  const [pending,setPending]=useState(false);
  const [failed,setFailed]=useState(false);
  async function request(){
    if(pending)return;
    setPending(true);
    setFailed(false);
    const next=!hand;
    try{
      if(await live.sendPresence({hand:next,status:next?'stuck':'working'}))setHand(next);
      else setFailed(true);
    }catch{setFailed(true);}
    finally{setPending(false);}
  }
  return <div className="min-w-0 max-w-full">
    <Button type="button" variant={hand?'default':'outline'} aria-pressed={hand}
      disabled={pending} className="h-auto min-h-11 max-w-full whitespace-normal" onClick={request}>
      <Hand aria-hidden className="mr-2 size-4 shrink-0"/>
      {pending?'Checking with the class…':hand?'Hand raised — lower':'Raise hand for help'}
    </Button>
    {failed&&<p role="alert" className="mt-2 max-w-xs text-sm">Could not confirm the change. Try again or ask your teacher directly.</p>}
  </div>;
}
