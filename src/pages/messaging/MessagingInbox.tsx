import DashboardLayout from '@/components/layout/DashboardLayout';
import { Search, Send, Paperclip, Star, Archive, Plus, MessageSquare, Check, CheckCheck, Circle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useState, useEffect, useRef, useCallback } from 'react';
import { db } from '@/lib/db';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { toast } from 'sonner';
import { DashboardSkeleton } from '@/components/ui/Skeletons';

interface Conversation {
  id: string;
  name: string;
  type: string;
  lastMessage: string;
  lastTime: string;
  unread: number;
  avatar: string;
}

interface Message {
  id: string;
  sender_name: string;
  content: string;
  created_at: string;
  mine: boolean;
  read: boolean;
  attachment_path?: string | null;
  attachment_name?: string | null;
}

/**
 * This inbox is feature-gated until UniPathway verifies the private attachment
 * bucket, conversation creation RPC, message columns and participant RLS.
 * A browser flag is not an authorisation boundary: backend checks remain mandatory.
 */
export default function MessagingInbox() {
  if (import.meta.env.VITE_UNIPATHWAY_PRIVATE_MESSAGING_ENABLED !== 'true') {
    return <DashboardLayout title="Private messages" subtitle="Centre messaging activation">
      <section aria-labelledby="messaging-activation" className="mx-auto max-w-2xl rounded-xl border bg-card p-6">
        <h2 id="messaging-activation" className="text-lg font-semibold">Private conversations are awaiting secure activation</h2>
        <p className="mt-3 text-sm text-muted-foreground">Messaging and file attachments are temporarily unavailable here. Your centre must verify conversation membership, storage permissions and private attachment delivery before enabling this workspace.</p>
        <p className="mt-3 text-sm">For urgent educational or safeguarding matters, use your centre's established contact process rather than uploading personal documents here.</p>
      </section>
    </DashboardLayout>;
  }
  return <EnabledMessagingInbox/>;
}
function EnabledMessagingInbox() {
  const { user } = useAuth();
  const [selectedConvo, setSelectedConvo] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [newConvoName, setNewConvoName] = useState('');
  const [newConvoOpen, setNewConvoOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [peopleSearch, setPeopleSearch] = useState('');
  const [people, setPeople] = useState<{ user_id: string; full_name: string; role_label: string | null }[]>([]);
  const [peopleLoading, setPeopleLoading] = useState(false);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());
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

  // Subscribe to presence changes
  useEffect(() => {
    const channel = supabase
      .channel('presence-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_presence' }, (payload) => {
        const p = payload.new as any;
        if (p) {
          setOnlineUsers(prev => {
            const next = new Set(prev);
            if (p.status === 'online') next.add(p.user_id);
            else next.delete(p.user_id);
            return next;
          });
          // Typing indicator
          if (p.typing_in === selectedConvo && p.user_id !== user?.id) {
            setTypingUsers(prev => prev.includes(p.user_id) ? prev : [...prev, p.user_id]);
            setTimeout(() => setTypingUsers(prev => prev.filter(id => id !== p.user_id)), 3000);
          }
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [selectedConvo, user]);

  const fetchConversations = useCallback(async () => {
    if (!user) return;
    const { data: parts } = await supabase
      .from('conversation_participants')
      .select('conversation_id')
      .eq('user_id', user.id);

    if (!parts || parts.length === 0) { setConversations([]); setLoading(false); return; }

    const convoIds = parts.map(p => p.conversation_id);
    const { data: convos } = await supabase
      .from('conversations')
      .select('*')
      .in('id', convoIds)
      .order('updated_at', { ascending: false });

    if (convos && convos.length > 0) {
      const mapped: Conversation[] = await Promise.all(convos.map(async (c: any) => {
        const { data: lastMsg } = await supabase
          .from('messages').select('content, created_at')
          .eq('conversation_id', c.id)
          .order('created_at', { ascending: false }).limit(1);

        const { count } = await supabase
          .from('messages').select('*', { count: 'exact', head: true })
          .eq('conversation_id', c.id).eq('read', false).neq('sender_id', user.id);

        return {
          id: c.id, name: c.name || 'Conversation', type: c.type,
          lastMessage: lastMsg?.[0]?.content || '',
          lastTime: lastMsg?.[0]?.created_at
            ? new Date(lastMsg[0].created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
            : '',
          unread: count || 0,
          avatar: (c.name || 'C').slice(0, 2).toUpperCase(),
        };
      }));
      setConversations(mapped);
      if (!selectedConvo && mapped.length > 0) setSelectedConvo(mapped[0].id);
    } else { setConversations([]); }
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchConversations(); }, [fetchConversations]);

  useEffect(() => {
    async function fetchMessages() {
      if (!selectedConvo) return;
      const { data } = await supabase
        .from('messages').select('*')
        .eq('conversation_id', selectedConvo)
        .order('created_at', { ascending: true });

      if (data) {
        setMessages(data.map((m: any) => ({
          id: m.id, sender_name: m.sender_name, content: m.content,
          created_at: new Date(m.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
          mine: m.sender_id === user?.id, read: m.read,
          attachment_path:m.attachment_path, attachment_name:m.attachment_name,
        })));
        // Mark as read
        await supabase.from('messages').update({ read: true })
          .eq('conversation_id', selectedConvo).neq('sender_id', user?.id || '').eq('read', false);
      }
    }
    fetchMessages();
  }, [selectedConvo, user]);

  // Real-time messages
  useEffect(() => {
    if (!selectedConvo) return;
    const channel = supabase
      .channel(`messages-${selectedConvo}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conversation_id=eq.${selectedConvo}` }, (payload) => {
        const m = payload.new as any;
        setMessages((prev) => {
          if (prev.some(msg => msg.id === m.id)) return prev;
          return [...prev, {
            id: m.id, sender_name: m.sender_name, content: m.content,
            created_at: new Date(m.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
            mine: m.sender_id === user?.id, read: m.read,
          attachment_path:m.attachment_path, attachment_name:m.attachment_name,
          }];
        });
        // Auto mark as read if it's not mine
        if (m.sender_id !== user?.id) {
          supabase.from('messages').update({ read: true }).eq('id', m.id);
        }
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [selectedConvo, user]);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const handleTyping = () => {
    if (!user || !selectedConvo) return;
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

  const handleSend = async () => {
    if (!message.trim() || !user || !selectedConvo) return;
    const {error}=await supabase.from('messages').insert({
      conversation_id: selectedConvo, sender_id: user.id, sender_name: user.name, content: message,
    });
    if(error){toast.error('Message was not sent. Please retry.');return;}
    setMessage('');
    // Clear typing
    supabase.from('user_presence').upsert({
      user_id: user.id, typing_in: null, status: 'online',
      last_seen: new Date().toISOString(), updated_at: new Date().toISOString(),
    } as any, { onConflict: 'user_id' });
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
    await fetchConversations();
    setSelectedConvo(id as string);
  };

  const handleCreateConversation = async () => {
    if (!newConvoName.trim() || !user) return;
    setCreating(true);
    const {data:id,error}=await db.rpc('create_unipathway_private_conversation',{p_name:newConvoName.trim()});
    if(error||!id){toast.error('Private conversation could not be created. Contact centre support.');setCreating(false);return;}
    const convo={id,name:newConvoName.trim(),type:'direct'};
    setConversations(prev => [{ id: convo.id, name: convo.name || 'Conversation', type: convo.type, lastMessage: '', lastTime: 'Now', unread: 0, avatar: (convo.name || 'C').slice(0, 2).toUpperCase() }, ...prev]);
    setSelectedConvo(convo.id);
    setNewConvoName(''); setNewConvoOpen(false); setCreating(false);
    toast.success('Conversation created');
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user || !selectedConvo) return;
    if(!user.tenantId){toast.error('Approved centre assignment required');return;}
    if(file.size>10*1024*1024){toast.error('Attachments must be 10 MB or smaller');return;}
    const path=`${user.tenantId}/${selectedConvo}/${user.id}/${crypto.randomUUID()}`;
    const bucket=supabase.storage.from('private-message-attachments');
    const {error}=await bucket.upload(path,file,{contentType:file.type||'application/octet-stream'});
    if(error){toast.error('Private upload failed. No file was shared.');return;}
    const {error:messageError}=await db.from('messages').insert({
      conversation_id:selectedConvo,sender_id:user.id,sender_name:user.name,
      content:'Private attachment',attachment_path:path,attachment_name:file.name.slice(0,255)
    });
    if(messageError){await bucket.remove([path]);toast.error('Attachment was not shared. Please retry.');return;}
    toast.success('Private file shared with conversation members');
    e.target.value='';
  };
  const openAttachment=async(path:string)=>{
    const {data,error}=await supabase.storage.from('private-message-attachments').createSignedUrl(path,60,{download:true});
    if(error||!data?.signedUrl){toast.error('Attachment access denied or expired');return;}
    window.open(data.signedUrl,'_blank','noopener,noreferrer');
  };

  const filteredConvos = conversations.filter(c => c.name.toLowerCase().includes(search.toLowerCase()));
  const selectedConversation = conversations.find(c => c.id === selectedConvo);

  if (loading) return <main tabIndex={-1}><DashboardSkeleton /></main>;

  return (
    <DashboardLayout title="Messages" subtitle="Inbox and announcements"
      actions={
        <Dialog open={newConvoOpen} onOpenChange={setNewConvoOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1.5"><Plus className="w-3.5 h-3.5" /> New Chat</Button>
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
      {conversations.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
            <MessageSquare className="w-8 h-8 text-primary" />
          </div>
          <h3 className="text-lg font-semibold mb-1">No conversations yet</h3>
          <p className="text-sm text-muted-foreground mb-4 max-w-sm">Start a new conversation to message lecturers, admissions, or classmates.</p>
          <Button onClick={() => setNewConvoOpen(true)} className="gap-1.5"><Plus className="w-4 h-4" /> Start a Conversation</Button>
        </div>
      ) : (
        <div className="flex gap-0 h-[calc(100vh-180px)] surface-card overflow-hidden rounded-xl">
          {/* Conversation List */}
          <div className="w-80 border-r border-border flex flex-col shrink-0">
            <div className="p-3 border-b border-border">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search messages..." className="w-full bg-secondary text-xs pl-9 pr-3 py-2 rounded-lg outline-none text-foreground placeholder:text-muted-foreground" />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto">
              {filteredConvos.map((c) => (
                <div key={c.id} onClick={() => setSelectedConvo(c.id)}
                  className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-default border-b border-border/30 ${selectedConvo === c.id ? 'bg-primary/5' : 'hover:bg-secondary/50'}`}
                >
                  <div className="relative">
                    <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <span className="text-[10px] font-bold text-primary">{c.avatar}</span>
                    </div>
                    {/* Online indicator */}
                    <Circle className={`w-3 h-3 absolute -bottom-0.5 -right-0.5 fill-current ${onlineUsers.size > 0 ? 'text-emerald-500' : 'text-muted-foreground/30'}`} />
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
                </div>
              ))}
            </div>
          </div>

          {/* Chat Area */}
          <div className="flex-1 flex flex-col">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-3">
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
                <Button variant="ghost" size="sm" className="w-8 h-8 p-0"><Star className="w-3.5 h-3.5" /></Button>
                <Button variant="ghost" size="sm" className="w-8 h-8 p-0"><Archive className="w-3.5 h-3.5" /></Button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.length === 0 && (
                <div className="flex items-center justify-center h-full text-sm text-muted-foreground">No messages yet. Send the first one!</div>
              )}
              {messages.map((m) => (
                <div key={m.id} className={`flex ${m.mine ? 'justify-end' : 'justify-start'}`}>
                  <div className="max-w-[70%]">
                    {!m.mine && <p className="text-[10px] font-semibold text-primary mb-0.5 ml-1">{m.sender_name}</p>}
                    <div className={`p-3 rounded-xl text-xs leading-relaxed ${m.mine ? 'bg-primary text-primary-foreground rounded-br-sm' : 'bg-secondary rounded-bl-sm'}`}>
                      {m.content}
                      {m.attachment_path&&<Button variant="outline" size="sm" className="mt-2 block" onClick={()=>void openAttachment(m.attachment_path!)}>Download {m.attachment_name||'attachment'}</Button>}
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
                <Button variant="ghost" size="sm" className="w-9 h-9 p-0 shrink-0" onClick={() => fileInputRef.current?.click()}>
                  <Paperclip className="w-4 h-4" />
                </Button>
                <textarea
                  value={message}
                  onChange={(e) => { setMessage(e.target.value); handleTyping(); }}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                  placeholder="Type a message..."
                  rows={1}
                  className="flex-1 bg-secondary text-sm px-3 py-2 rounded-lg outline-none text-foreground placeholder:text-muted-foreground resize-none"
                />
                <Button size="sm" className="h-9 w-9 p-0 shrink-0" onClick={handleSend}>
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
