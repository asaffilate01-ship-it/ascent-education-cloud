import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Mail, RefreshCw, Search, ArrowDownLeft, ArrowUpRight, FolderPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { db } from '@/lib/db';

export const domainMailEnabled =
  import.meta.env.VITE_UNIPATHWAY_DOMAIN_MAIL_ENABLED === 'true';
type Entry = {
  id: string;
  sender: string;
  addresses: string;
  subject: string;
  occurred: string;
  source: string;
  direction: string;
  mailbox: string;
  opened: boolean;
};
type Detail = Entry & {
  body: string;
  captured: string;
  attachments: number;
  sha256: string | null;
  history?: { actor: string; opened: string; audit: boolean }[];
};
type Results = {
  items: Entry[];
  unread: number;
  canAudit: boolean;
  assignedInbox?: string | null;
};
const date = (stamp: string) =>
  new Date(stamp).toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short', timeZone: 'Asia/Karachi',
  });
const filters = [
  ['all', 'All mail'],
  ['inbound', 'Inbox'],
  ['outbound', 'Sent'],
  ['unread', 'Unread'],
];
export function DomainMail({ centre, canFile = false }: { centre: string; canFile?: boolean }) {
  const [query, setQuery] = useState({
    folder: 'all',
    search: '',
    page: 0,
    audit: false,
    id: '',
  });
  const [input, setInput] = useState('');
  const [list, setList] = useState<Results>();
  const [detail, setDetail] = useState<Detail>();
  const [status, setStatus] = useState('loading');
  const run = useRef(0);
  const invalidate = useCallback(() => {
    run.current += 1;
  }, []);
  const load = useCallback(
    async (background = false) => {
      const n = ++run.current;
      if (!background) {
        setStatus('loading');
        setList(undefined);
        setDetail(undefined);
      }
      try {
        const { data, error } = await db.rpc('uni_email_history', {
          p_centre: centre,
          p_folder: query.folder,
          p_search: query.search,
          p_page: query.page,
          p_audit: query.audit,
          p_message: query.id || null,
        });
        if (run.current !== n) return;
        if (error?.code === '42501') {
          setList(undefined);
          setDetail(undefined);
          setStatus('denied');
          return;
        }
        if (error || !data) throw Error();
        if (query.id) {
          if (data.id !== query.id || typeof data.body !== 'string')
            throw Error();
          setDetail(data);
          window.dispatchEvent(new Event('uni:mail-refresh'));
        } else {
          if (!Array.isArray(data.items)) throw Error();
          setList(data);
        }
        setStatus('ready');
      } catch {
        if (run.current === n) {
          setList(undefined);
          setDetail(undefined);
          setStatus('error');
        }
      }
    },
    [centre, query],
  );
  useEffect(() => {
    void load();
    return invalidate;
  }, [load, invalidate]);
  useEffect(() => {
    // Never reopen a message on a timer. Detail reads create an audit record.
    if (query.id || status !== 'ready') return;
    let pending = false;
    const refresh = async () => {
      if (pending || document.visibilityState !== 'visible') return;
      pending = true;
      try {
        await load(true);
      } finally {
        pending = false;
      }
    };
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load, query.id, status]);
  const back = () => setQuery({ ...query, id: '' });
  return (
    <section
      aria-label="Personal correspondence"
      className="mb-6 min-w-0 rounded-2xl border bg-card shadow-sm [overflow-wrap:anywhere]"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <Mail aria-hidden className="size-5 text-primary" />
          <div>
            <h2 className="font-bold">
              {query.audit ? 'Domain archive' : 'My email'}
            </h2>
            <p className="text-sm text-muted-foreground">
              {query.audit
                ? 'Restricted access · Opens are logged'
                : list
                  ? list.unread + ' unread · Pakistan time'
                  : 'UniPathway correspondence'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canFile && !query.audit && !query.id && list && (
            <Button asChild><a href="/case-files?compose=1">Write from case</a></Button>
          )}
          {(query.audit || list?.canAudit) && (
            <Button
              variant="outline"
              onClick={() => {
                setInput('');
                setQuery({
                  folder: 'all',
                  search: '',
                  page: 0,
                  audit: !query.audit,
                  id: '',
                });
              }}
            >
              {query.audit ? 'My email' : 'Domain archive'}
            </Button>
          )}
          {query.id ? (
            <Button variant="outline" onClick={back}>
              <ArrowLeft aria-hidden />
              Back to list
            </Button>
          ) : (
            <Button
              variant="ghost"
              aria-label="Refresh email"
              disabled={status === 'loading'}
              onClick={() => void load()}
            >
              <RefreshCw aria-hidden />
            </Button>
          )}
        </div>
      </header>
      {list?.assignedInbox && !query.audit && (
        <p className="border-b bg-muted/40 px-5 py-3 text-sm">
          <strong>{list.assignedInbox}</strong> · {canFile ? 'File a message to reply or assign a follow-up.' : 'Synced copies · Open webmail to reply.'}
        </p>
      )}
      {!query.id && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex flex-wrap gap-1">
            {filters.map(([key, label]) => (
              <Button
                className="min-h-11 px-1.5 text-xs sm:px-3 sm:text-sm"
                key={key}
                aria-pressed={query.folder === key}
                variant={query.folder === key ? 'default' : 'ghost'}
                onClick={() => setQuery({ ...query, folder: key, page: 0 })}
              >
                {label}
              </Button>
            ))}
          </div>
          <form
            className="flex w-full min-w-0 gap-1 sm:w-96"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              setQuery({ ...query, search: input.trim(), page: 0 });
            }}
          >
            <Input
              type="search"
              className="min-h-11 min-w-0"
              maxLength={150}
              aria-label="Search email"
              placeholder="Subject or address"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (!e.target.value)
                  setQuery({ ...query, search: '', page: 0 });
              }}
            />
            <Button
              className="min-h-11"
              variant="outline"
              aria-label="Search messages"
            >
              <Search aria-hidden />
            </Button>
            {(input||query.search)&&<Button type="button" variant="ghost" onClick={()=>{setInput('');setQuery({...query,page:0,search:''})}}>Clear</Button>}
          </form>
        </div>
      )}
      {status === 'loading' && (
        <p role="status" className="p-5">
          Checking your mail…
        </p>
      )}
      {(status === 'error' || status === 'denied') && (
        <div role="alert" className="p-5">
          <p>
            {status === 'denied'
              ? 'A verified account and two-step sign-in are required to view this mail.'
              : 'Email could not be loaded. Check your connection and try again.'}
          </p>
          {status === 'denied' && (
            <a className="mr-3 inline-block py-3 underline" href="/settings">
              Open settings for two-factor authentication
            </a>
          )}
          <Button variant="outline" onClick={() => void load()}>
            Try again
          </Button>
        </div>
      )}
      {list && (
        <>
          {!list.items.length && (
            <p
              role="status"
              className="px-5 pb-6 text-sm text-muted-foreground"
            >
              {query.search || query.page
                ? 'No matching messages.'
                : query.folder === 'unread'
                  ? 'No unread messages in the archive.'
                  : 'No synced messages here yet. Check webmail for the original messages.'}
            </p>
          )}
          {list.items.slice(0, 20).map((item) => {
            const incoming = item.direction === 'inbound';
            const unread = incoming && !item.opened;
            return (
              <button
                type="button"
                className="grid w-full grid-cols-[auto_minmax(0,1fr)] items-start gap-3 border-t p-4 text-left hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:px-5" 
                key={item.id}
                onClick={() => setQuery({ ...query, id: item.id })}
              >
                <span aria-hidden className={`rounded-full p-2 ${unread?'bg-primary text-primary-foreground':'bg-muted text-muted-foreground'}`}>
                  {incoming?<ArrowDownLeft size={16}/>:<ArrowUpRight size={16}/>}
                </span>
                <span className="min-w-0">
                <span className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span className="min-w-0 font-semibold">
                    {incoming ? 'From ' + item.sender : 'To ' + item.addresses}
                  </span>
                  <time>{date(item.occurred)}</time>
                </span>
                <span
                  className={
                    'mt-1 block line-clamp-2 text-sm ' +
                    (unread ? 'font-bold' : 'font-medium')
                  }
                >
                  {unread && (
                    <span className="mr-2 text-primary">Unread ·</span>
                  )}
                  <bdi>{item.subject || '(No subject)'}</bdi>
                </span>
                {query.audit && (
                  <span className="text-xs">
                    {item.mailbox} · {item.source}
                  </span>
                )}
                </span>
              </button>
            );
          })}
          {(query.page > 0 || list.items.length > 20) && (
            <footer className="flex items-center justify-between border-t p-4">
              <Button
                variant="outline"
                disabled={!query.page}
                onClick={() => setQuery({ ...query, page: query.page - 1 })}
              >
                Previous
              </Button>
              Page {query.page + 1}
              <Button
                variant="outline"
                disabled={list.items.length <= 20}
                onClick={() => setQuery({ ...query, page: query.page + 1 })}
              >
                Next
              </Button>
            </footer>
          )}
        </>
      )}
      {detail && (
        <article className="p-5">
          <h3 className="text-lg font-semibold">
            {detail.subject || '(No subject)'}
          </h3>
          <div className="mt-2 text-sm text-muted-foreground [overflow-wrap:anywhere]">
            <p>From {detail.sender}</p>
            <p>To {detail.addresses}</p>
            <p>
              {date(detail.occurred)} ·{' '}
              {detail.source === 'imap' ? 'Mailbox copy' : 'Provider accepted'}
            </p>
          </div>
          {canFile && !query.audit && (
            <div className="my-4 flex flex-wrap items-center gap-3 border-y py-3">
              <Button asChild><a href={'/case-files?message=' + encodeURIComponent(detail.id)}>
                <FolderPlus aria-hidden className="mr-2 size-4"/>File email
              </a></Button>
              <span className="text-sm text-muted-foreground">Choose a case to reply, forward text or assign a task.</span>
            </div>
          )}
          <p dir="auto" className="my-5 whitespace-pre-wrap text-base leading-7 [overflow-wrap:anywhere]">
            {detail.body || 'No plain text available.'}
          </p>
          {detail.attachments > 0 && (
            <p>Open the original in webmail for attachments.</p>
          )}
          {query.audit && (
            <p className="border-t pt-3 text-xs text-muted-foreground">
              {detail.mailbox} · {detail.source} · Recorded{' '}
              {date(detail.captured)} · {detail.id}{' '}
              {detail.sha256 && ' · SHA-256 ' + detail.sha256}
            </p>
          )}
          {query.audit && detail.history && (
            <details className="mt-4 rounded-lg border p-3 text-sm">
              <summary className="cursor-pointer font-semibold">
                Access history
              </summary>
              <p className="mt-2 text-xs text-muted-foreground">
                Last 100 opens, including this review. Times are in Pakistan.
              </p>
              <ol className="mt-3 divide-y">
                {detail.history.map((entry, index) => (
                  <li className="py-2" key={index}>
                    <p>
                      {entry.audit ? 'Audit review' : 'Personal inbox'} ·{' '}
                      {date(entry.opened)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Account {entry.actor}
                    </p>
                  </li>
                ))}
              </ol>
            </details>
          )}
        </article>
      )}
    </section>
  );
}

