import DashboardLayout from '@/components/layout/DashboardLayout';
import { Search, Send, Paperclip, RefreshCw, ArrowLeft, Plus, MessageSquare, Check, CheckCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useState, useEffect, useRef, useCallback } from 'react';
import { db } from '@/lib/db';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { DashboardSkeleton } from '@/components/ui/Skeletons';
import {pagedRows,rowsByIds} from '@/lib/pagedRows';
import type {Tables} from '@/integrations/supabase/types';
import {scopedInboxMessage,scopedInboxSnapshot,mergeInboxMessages,type ScopedInboxMessage} from '@/lib/messagingScope';

interface Conversation {
  id: string;
  name: string;
  type: string;
  lastMessage: string;
  lastTime: string;
  unread: number;
  avatar: string;
}

type Message=ScopedInboxMessage;

/**
 * This inbox is feature-gated until UniPathway verifies the private attachment
 * bucket, conversation creation RPC, message columns and participant RLS.
 * A browser flag is not an authorisation boundary: backend checks remain mandatory.
 */
export default function MessagingInbox() {
  const {user,loading}=useAuth();
  if (import.meta.env.VITE_UNIPATHWAY_PRIVATE_MESSAGING_ENABLED !== 'true') {
    return <DashboardLayout title="Private messages" subtitle="Centre messaging activation">
      <section aria-labelledby="messaging-activation" className="mx-auto max-w-2xl rounded-xl border bg-card p-6">
        <h2 id="messaging-activation" className="text-lg font-semibold">Private conversations are awaiting secure activation</h2>
        <p className="mt-3 text-sm text-muted-foreground">Messaging and file attachments are temporarily unavailable here. Your centre must verify conversation membership, storage permissions and private attachment delivery before enabling this workspace.</p>
        <p className="mt-3 text-sm">For urgent educational or safeguarding matters, use your centre's established contact process rather than uploading personal documents here.</p>
      </section>
    </DashboardLayout>;
  }
  if(loading)return <main tabIndex={-1}><DashboardSkeleton/></main>;
  if(!user?.id||!user.tenantId||!user.roles?.includes(user.role))return <DashboardLayout title="Private messages"><p role="alert">A verified centre account is required.</p></DashboardLayout>;
  return <EnabledMessagingInbox key={[user.id,user.tenantId,user.role,user.roles.join(',')].join(':')}/>;
}
function EnabledMessagingInbox() {
  const { user } = useAuth();
  const [selectedConvo, setSelectedConvo] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError,setListError]=useState(''),[messageError,setMessageError]=useState('');
  const [messageScope,setMessageScope]=useState<string|null>(null),[refreshThread,setRefreshThread]=useState(0);
  const [mobileChatOpen,setMobileChatOpen]=useState(false),[writing,setWriting]=useState(false);
  const listSequence=useRef(0),writeLock=useRef(false),alive=useRef(true),selection=useRef<string|null>(null),draftScope=useRef<string|null>(null),pickerScope=useRef<string|null>(null);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;listSequence.current++;selection.current=null;pickerScope.current=null;clearTimeout(typingTimeoutRef.current)}},[]);
  const [newConvoName, setNewConvoName] = useState('');
  const [newConvoOpen, setNewConvoOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [peopleSearch, setPeopleSearch] = useState('');
  const [people, setPeople] = useState<{ user_id: string; full_name: string; role_label: string | null }[]>([]);
  const [peopleLoading, setPeopleLoading] = useState(false);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout>>();

  // Update own presence
  useEffect(() => {
    if (!user) return;
    const updatePresence = async () => {
      await supabase.from('user_presence').upsert({
        user_id: user.id,
        status: 'online',
        last_seen: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      } as any, { onConflict: 'user_id' });
    };
    updatePresence();
    const interval = setInterval(updatePresence, 30000);

    // Go offline on unmount
    return () => {
      clearInterval(interval);
      supabase.from('user_presence').upsert({
        user_id: user.id,
        status: 'offline',
        last_seen: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      } as any, { onConflict: 'user_id' });
    };
  }, [user]);

  // Only a typing indicator for the selected thread; never infer all
  // contacts' online status from an unrelated presence event.
  useEffect(() => {
    let active=true;
    const timers:ReturnType<typeof setTimeout>[]=[];
    setTypingUsers([]);
    const channel = supabase
      .channel('presence-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_presence' }, (payload) => {
        const p = payload.new as {typing_in?:string;user_id?:string};
        if(active&&selectedConvo&&p?.typing_in===selectedConvo&&p.user_id&&p.user_id!==user?.id){
          const id=p.user_id;
          setTypingUsers(prev=>prev.includes(id)?prev:[...prev,id]);
          timers.push(setTimeout(()=>{if(active)setTypingUsers(prev=>prev.filter(x=>x!==id))},3000));
        }
      }).subscribe();
    return()=>{active=false;timers.forEach(clearTimeout);supabase.removeChannel(channel)};
  },[selectedConvo,user]);

  const fetchConversations=useCallback(async()=>{
    if(!user?.id||!user.tenantId)return null;
    const ticket=++listSequence.current,tenant=user.tenantId;
    const current=()=>alive.current&&ticket===listSequence.current;
    setLoading(true);setListError('');
    try{
      const parts=await pagedRows<{id:string;conversation_id:string}>(()=>supabase.from('conversation_participants').select('id,conversation_id').eq('user_id',user.id),current);
      const ids=[...new Set(parts.map(p=>p.conversation_id))];
      if(ids.length!==parts.length||ids.some(id=>typeof id!=='string'||!id)||ids.length>500)throw Error('Membership requires review');
      const rows=await rowsByIds<Pick<Tables<'conversations'>,'id'|'name'|'type'|'tenant_id'|'updated_at'>>(ids,chunk=>()=>supabase.from('conversations').select('id,name,type,tenant_id,updated_at').in('id',chunk).eq('tenant_id',tenant),current);
      if(!current())return null;
      if(rows.some(c=>c.tenant_id!==tenant||!ids.includes(c.id))||new Set(rows.map(c=>c.id)).size!==rows.length)throw Error('Unverified conversation membership');
      const mapped:Conversation[]=[];
      // Keep bounded concurrent summary queries instead of a network fan-out.
      for(let offset=0;offset<rows.length;offset+=10){
        const batch=await Promise.all(rows.slice(offset,offset+10).map(async c=>{
          const [last,unread]=await Promise.all([
            supabase.from('messages').select('conversation_id,content,created_at').eq('conversation_id',c.id).order('created_at',{ascending:false}).limit(1),
            supabase.from('messages').select('id',{count:'exact',head:true}).eq('conversation_id',c.id).eq('read',false).neq('sender_id',user.id)]);
          if(last.error||unread.error||!Array.isArray(last.data)||last.data.some(m=>m.conversation_id!==c.id)||typeof unread.count!=='number')throw Error('Summary unavailable');
          return {id:c.id,name:c.name||'Conversation',type:c.type,lastMessage:last.data[0]?.content||'',lastTime:last.data[0]?.created_at?new Date(last.data[0].created_at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):'',unread:unread.count,avatar:(c.name||'C').slice(0,2).toUpperCase()};
        }));
        if(!current())return null;
        mapped.push(...batch);
      }
      const updated=new Map(rows.map(c=>[c.id,c.updated_at]));
      mapped.sort((a,b)=>(updated.get(b.id)||'').localeCompare(updated.get(a.id)||'')||a.id.localeCompare(b.id));
      setConversations(mapped);setSelectedConvo(prev=>mapped.some(c=>c.id===prev)?prev:mapped[0]?.id||null);
      if(!mapped.length)setMobileChatOpen(false);
      return mapped;
    }catch{if(current()){setConversations([]);setSelectedConvo(null);setListError('Conversation membership or summaries could not be verified. Refresh before continuing.');}return null}
    finally{if(current())setLoading(false)}
  },[user]);
  useEffect(()=>{void fetchConversations();return()=>{listSequence.current++}},[fetchConversations]);

  const selectedExists=conversations.some(c=>c.id===selectedConvo);
  // One lifecycle owns both the history snapshot and buffered realtime
  // events. A late response cannot replace another thread's messages.
  useEffect(()=>{
    selection.current=selectedConvo;
    if(draftScope.current!==selectedConvo){draftScope.current=selectedConvo;pickerScope.current=null;setMessage('');}
    setMessages([]);setMessageScope(null);setMessageError('');
    if(!selectedConvo||!selectedExists||loading||listError||!user?.tenantId)return;
    let active=true,loaded=false;
    const convo=selectedConvo,tenant=user.tenantId,buffer=new Map<string,Message>();
    const channel=supabase.channel('messages-'+convo)
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'messages',filter:'conversation_id=eq.'+convo},payload=>{
        if(!active)return;
        const incoming=scopedInboxMessage(payload.new,convo,user.id,tenant);
        if(!incoming)return;
        if(!loaded)buffer.set(incoming.id,incoming);
        else setMessages(previous=>mergeInboxMessages(previous,[incoming],convo));
      }).subscribe();
    void(async()=>{
      try{
        const rows=await pagedRows<Tables<'messages'>>(()=>supabase.from('messages').select('*').eq('conversation_id',convo),()=>active);
        if(!active)return;
        const snapshot=scopedInboxSnapshot(rows,convo,user.id,tenant);
        setMessages(mergeInboxMessages(snapshot,[...buffer.values()],convo));loaded=true;buffer.clear();setMessageScope(convo);
        // Preserve the existing backend read-receipt contract; scope it to
        // this verified conversation and current signed-in member.
        await supabase.from('messages').update({read:true}).eq('conversation_id',convo).neq('sender_id',user.id).eq('read',false);
      }catch{if(active){setMessages([]);setMessageScope(null);setMessageError('Messages could not be verified for this conversation. Retry before sending.');}}
    })();
    return()=>{active=false;buffer.clear();supabase.removeChannel(channel)};
  },[selectedConvo,selectedExists,user,loading,listError,refreshThread]);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const handleTyping = () => {
    if (!user || !selectedConvo || messageScope!==selectedConvo) return;
    clearTimeout(typingTimeoutRef.current);
    supabase.from('user_presence').upsert({
      user_id: user.id, typing_in: selectedConvo, status: 'online',
      last_seen: new Date().toISOString(), updated_at: new Date().toISOString(),
    } as any, { onConflict: 'user_id' });
    typingTimeoutRef.current = setTimeout(() => {
      supabase.from('user_presence').upsert({
        user_id: user.id, typing_in: null, status: 'online',
        last_seen: new Date().toISOString(), updated_at: new Date().toISOString(),
      } as any, { onConflict: 'user_id' });
    }, 2000);
  };

  const handleSend=async()=>{
    if(!canCompose||!user||!selectedConvo||!message.trim()||writeLock.current)return;
    const convo=selectedConvo,text=message;
    writeLock.current=true;setWriting(true);
    try{
      const {error}=await supabase.from('messages').insert({conversation_id:convo,sender_id:user.id,sender_name:user.name,content:text});
      if(error)throw Error();
      if(alive.current&&selection.current===convo){setMessage('');setRefreshThread(v=>v+1)}
    }catch{if(alive.current)toast.error('Message delivery was not confirmed. Check the conversation before retrying.')}
    finally{writeLock.current=false;if(alive.current)setWriting(false)}
  };

  useEffect(() => {
    if (!newConvoOpen || !user) return;
    let active = true;
    setPeopleLoading(true);
    const t = setTimeout(async () => {
      const { data, error } = await db.rpc('unipathway_message_directory', { p_search: peopleSearch.trim() || null });
      if (!active) return;
      setPeople(error || !Array.isArray(data) ? [] : data);
      setPeopleLoading(false);
    }, 250);
    return () => { active = false; clearTimeout(t); };
  }, [newConvoOpen, peopleSearch, user]);

  const handleStartChat = async (person: { user_id: string; full_name: string }) => {
    if (!user) return;
    setCreating(true);
    const { data: id, error } = await db.rpc('start_unipathway_direct_conversation', { p_recipient: person.user_id });
    setCreating(false);
    if (error || !id) { toast.error(error?.message?.includes('staff only') ? 'You can message centre staff only.' : 'Chat could not be started. Please try again.'); return; }
    setNewConvoOpen(false); setPeopleSearch('');
    const verified=await fetchConversations();
    if(verified?.some(c=>c.id===id)){selection.current=id as string;pickerScope.current=null;setSelectedConvo(id as string);setMobileChatOpen(true)}else toast.error('Conversation membership was not confirmed. Refresh before continuing.');
  };

  const handleCreateConversation = async () => {
    if (!newConvoName.trim() || !user) return;
    setCreating(true);
    const {data:id,error}=await db.rpc('create_unipathway_private_conversation',{p_name:newConvoName.trim()});
    if(error||!id){toast.error('Private conversation could not be created. Contact centre support.');setCreating(false);return;}
    const verified=await fetchConversations();
    setCreating(false);
    if(!verified?.some(c=>c.id===id)){toast.error('Thread creation was not confirmed. Refresh before retrying.');return}
    selection.current=id as string;pickerScope.current=null;setSelectedConvo(id as string);setMobileChatOpen(true);
    setNewConvoName('');setNewConvoOpen(false);toast.success('Conversation created');
  };

  const handleFileUpload=async(e:React.ChangeEvent<HTMLInputElement>)=>{
    const file=e.target.files?.[0],intended=pickerScope.current;e.target.value='';pickerScope.current=null;
    if(!file||!user?.tenantId||!selectedConvo||intended!==selectedConvo||!canCompose||writeLock.current)return;
    if(file.size>10*1024*1024){toast.error('Attachments must be 10 MB or smaller');return;}
    const convo=selectedConvo,path=user.tenantId+'/'+convo+'/'+user.id+'/'+crypto.randomUUID();
    const bucket=supabase.storage.from('private-message-attachments');
    writeLock.current=true;setWriting(true);
    try{
      const {error}=await bucket.upload(path,file,{contentType:file.type||'application/octet-stream'});
      if(error)throw Error();
      const {error:messageError}=await db.from('messages').insert({conversation_id:convo,sender_id:user.id,sender_name:user.name,content:'Private attachment',attachment_path:path,attachment_name:file.name.slice(0,255)});
      if(messageError)throw Error();
      if(alive.current&&selection.current===convo){toast.success('Private file shared with conversation members');setRefreshThread(v=>v+1)}
    }catch{
      // A transport failure may have followed a committed message. Do not
      // delete a potentially referenced object or assert delivery failed.
      if(alive.current)toast.error('Attachment delivery was not confirmed. Check the conversation before retrying.');
    }finally{writeLock.current=false;if(alive.current)setWriting(false)}
  };
  const openAttachment=async(path:string)=>{
    const convo=selectedConvo;
    if(!convo||!canCompose||!messages.some(m=>m.conversation_id===convo&&m.attachment_path===path))return;
    const {data,error}=await supabase.storage.from('private-message-attachments').createSignedUrl(path,60,{download:true});
    if(!alive.current||selection.current!==convo)return;
    if(error||!data?.signedUrl){toast.error('Attachment access denied or expired');return;}
    window.open(data.signedUrl,'_blank','noopener,noreferrer');
  };

  const filteredConvos = conversations.filter(c => c.name.toLowerCase().includes(search.toLowerCase()));
  const selectedConversation = conversations.find(c => c.id === selectedConvo);
  const canCompose=!!selectedConversation&&messageScope===selectedConvo&&!listError&&!messageError&&!loading&&!writing;
  const visibleMessages=messageScope===selectedConvo?messages:[];

  if (loading) return <main tabIndex={-1}><DashboardSkeleton /></main>;

  return (
    <DashboardLayout title="Messages" subtitle="Inbox and announcements"
      actions={
        <Dialog open={newConvoOpen} onOpenChange={setNewConvoOpen}>
          <DialogTrigger asChild>
            <Button size="sm" disabled={writing} className="gap-1.5"><Plus className="w-3.5 h-3.5" /> New Chat</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Start a chat</DialogTitle></DialogHeader>
            <div className="space-y-3 pt-2">
              <label htmlFor="people-search" className="text-sm font-medium">Find someone at your centre</label>
              <input id="people-search" value={peopleSearch} onChange={(e) => setPeopleSearch(e.target.value)} placeholder="Search by name" className="w-full bg-secondary text-sm px-3 py-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring" autoComplete="off" />
              <ul className="max-h-72 overflow-y-auto divide-y rounded-lg border" aria-label="People you can message" aria-busy={peopleLoading}>
                {peopleLoading && people.length === 0 && <li className="px-3 py-3 text-sm text-muted-foreground">Searching…</li>}
                {!peopleLoading && people.length === 0 && <li className="px-3 py-3 text-sm text-muted-foreground">No matching people. Students can message centre staff.</li>}
                {people.map((p) => (
                  <li key={p.user_id}>
                    <button type="button" disabled={creating} onClick={() => handleStartChat(p)} className="flex w-full min-h-11 items-center gap-3 px-3 py-2 text-left hover:bg-secondary disabled:opacity-60">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{p.full_name.slice(0, 2).toUpperCase()}</span>
                      <span className="min-w-0"><span className="block truncate text-sm font-medium">{p.full_name}</span>{p.role_label && <span className="block truncate text-xs capitalize text-muted-foreground">{p.role_label}</span>}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <details className="text-sm">
                <summary className="cursor-pointer text-muted-foreground">Or create a private notes thread</summary>
                <div className="mt-2 space-y-2">
                  <input value={newConvoName} onChange={(e) => setNewConvoName(e.target.value)} placeholder="Thread name" className="w-full bg-secondary text-sm px-3 py-2 rounded-lg outline-none" />
                  <Button variant="outline" onClick={handleCreateConversation} disabled={creating} className="w-full">{creating ? 'Creating…' : 'Create thread'}</Button>
                </div>
              </details>
            </div>
          </DialogContent>
        </Dialog>
      }
    >
      {listError?<section role="alert" className="space-y-3 rounded-xl border p-5"><p>{listError}</p><Button variant="outline" onClick={()=>void fetchConversations()}>Refresh conversations</Button></section>:conversations.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
            <MessageSquare className="w-8 h-8 text-primary" />
          </div>
          <h3 className="text-lg font-semibold mb-1">No conversations yet</h3>
          <p className="text-sm text-muted-foreground mb-4 max-w-sm">Start a new conversation to message lecturers, admissions, or classmates.</p>
          <Button onClick={() => setNewConvoOpen(true)} className="gap-1.5"><Plus className="w-4 h-4" /> Start a Conversation</Button>
        </div>
      ) : (
        <div className="flex gap-0 min-h-[420px] h-[calc(100dvh-180px)] surface-card overflow-hidden rounded-xl">
          {/* Conversation List */}
          <div className={'w-full md:w-80 border-r border-border flex-col shrink-0 '+(mobileChatOpen?'hidden md:flex':'flex')}>
            <div className="p-3 border-b border-border">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input aria-label="Search conversations" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search conversations..." className="w-full bg-secondary text-xs pl-9 pr-3 py-2 rounded-lg outline-none text-foreground placeholder:text-muted-foreground" />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto">
              {filteredConvos.map((c) => (
                <button type="button" key={c.id} disabled={writing} aria-pressed={selectedConvo===c.id} onClick={()=>{selection.current=c.id;pickerScope.current=null;setSelectedConvo(c.id);setMobileChatOpen(true)}}
                  className={`flex w-full text-left items-center gap-3 px-4 py-3 cursor-pointer transition-default border-b border-border/30 ${selectedConvo === c.id ? 'bg-primary/5' : 'hover:bg-secondary/50'}`}
                >
                  <div className="relative">
                    <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <span className="text-[10px] font-bold text-primary">{c.avatar}</span>
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold truncate">{c.name}</p>
                      <span className="text-[10px] text-muted-foreground shrink-0 ml-2">{c.lastTime}</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground truncate mt-0.5">{c.lastMessage}</p>
                  </div>
                  {c.unread > 0 && (
                    <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold flex items-center justify-center shrink-0">{c.unread}</span>
                  )}
                </button>
              ))}
              {!filteredConvos.length&&<p className="p-4 text-sm text-muted-foreground">No matching conversations.</p>}
            </div>
          </div>

          {/* Chat Area */}
          <div className={'min-w-0 flex-1 flex-col '+(mobileChatOpen?'flex':'hidden md:flex')}>
            <div className="p-4 border-b border-border flex items-center justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <Button variant="ghost" size="icon" aria-label="Back to conversations" className="md:hidden" disabled={writing} onClick={()=>setMobileChatOpen(false)}><ArrowLeft/></Button>
                <div className="relative">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                    <span className="text-[10px] font-bold text-primary">{selectedConversation?.avatar || '?'}</span>
                  </div>
                </div>
                <div>
                  <p className="text-sm font-semibold">{selectedConversation?.name || 'Select a conversation'}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {typingUsers.length > 0 ? (
                      <span className="text-primary animate-pulse">typing...</span>
                    ) : (
                      <span className="capitalize">{selectedConversation?.type || ''}</span>
                    )}
                  </p>
                </div>
              </div>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" aria-label="Refresh conversation" disabled={!selectedConversation||writing} onClick={()=>setRefreshThread(v=>v+1)}><RefreshCw/></Button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messageError?<p role="alert" className="text-sm">{messageError}</p>:messageScope!==selectedConvo?<p role="status" className="text-sm">Verifying conversation…</p>:visibleMessages.length===0?<p className="flex items-center justify-center h-full text-sm text-muted-foreground">No messages yet. Send the first one!</p>:null}
              {visibleMessages.map((m) => (
                <div key={m.id} className={`flex ${m.mine ? 'justify-end' : 'justify-start'}`}>
                  <div className="max-w-[70%]">
                    {!m.mine && <p className="text-[10px] font-semibold text-primary mb-0.5 ml-1">{m.sender_name}</p>}
                    <div className={`p-3 rounded-xl text-xs leading-relaxed ${m.mine ? 'bg-primary text-primary-foreground rounded-br-sm' : 'bg-secondary rounded-bl-sm'}`}>
                      {m.content}
                      {m.attachment_path&&<Button variant="outline" size="sm" className="mt-2 block" disabled={!canCompose} onClick={()=>void openAttachment(m.attachment_path!)}>Download {m.attachment_name||'attachment'}</Button>}
                    </div>
                    <div className={`flex items-center gap-1 mt-0.5 ${m.mine ? 'justify-end mr-1' : 'ml-1'}`}>
                      <span className="text-[9px] text-muted-foreground">{m.created_at}</span>
                      {m.mine && (
                        m.read
                          ? <CheckCheck className="w-3 h-3 text-blue-500" />
                          : <Check className="w-3 h-3 text-muted-foreground" />
                      )}
                    </div>
                  </div>
                </div>
              ))}
              {typingUsers.length > 0 && (
                <div className="flex justify-start">
                  <div className="bg-secondary rounded-xl px-4 py-2">
                    <div className="flex gap-1">
                      <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="p-3 border-t border-border">
              <div className="flex gap-2 items-end">
                <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileUpload} />
                <Button variant="ghost" size="icon" aria-label="Attach private file" disabled={!canCompose} className="shrink-0" onClick={()=>{pickerScope.current=selectedConvo;fileInputRef.current?.click()}}>
                  <Paperclip className="w-4 h-4" />
                </Button>
                <textarea
                  value={message}
                  disabled={!canCompose}
                  aria-label="Message"
                  onChange={(e) => { setMessage(e.target.value); handleTyping(); }}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                  placeholder="Type a message..."
                  rows={1}
                  className="min-w-0 flex-1 bg-secondary text-sm px-3 py-2 rounded-lg outline-none text-foreground placeholder:text-muted-foreground resize-none"
                />
                <Button size="icon" aria-label="Send message" disabled={!canCompose||!message.trim()} className="shrink-0" onClick={handleSend}>
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
