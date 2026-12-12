import React, { useEffect, useRef, useState } from 'react';
import { Bot, MessageCircleQuestion, Send, ShieldCheck, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../features/auth/AuthContext';
import { FormattedAiMessage } from '../ui/FormattedAiMessage';

interface ChatMessage {
  id?: string;
  role: 'assistant' | 'user';
  content: string;
}

export const HelpLauncher: React.FC = () => {
  const { user, profile, role } = useAuth();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'ai' | 'support'>('ai');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content: 'Ask me about a lesson, lab, certificate, or finding your way around PcCharm.',
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [supportMessages, setSupportMessages] = useState<ChatMessage[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, supportMessages, open]);

  useEffect(() => {
    if (!open || tab !== 'support' || !user) return;
    let active = true;

    const loadOrCreateTicket = async () => {
      const { data: existing } = await supabase
        .from('support_tickets')
        .select('id')
        .eq('user_id', user.id)
        .in('status', ['open', 'waiting'])
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!active) return;
      let id = existing?.id as string | undefined;
      if (!id) {
        const { data: created } = await supabase
          .from('support_tickets')
          .insert({
            user_id: user.id,
            subject: 'PcCharm in-site support request',
            status: 'open',
            priority: 'normal',
          })
          .select('id')
          .single();
        id = created?.id;
      }
      if (!id) return;
      setTicketId(id);

      const { data: rows } = await supabase
        .from('support_messages')
        .select('id, body, is_staff')
        .eq('ticket_id', id)
        .order('created_at', { ascending: true });
      setSupportMessages(
        (rows || []).map((row) => ({
          id: row.id,
          role: row.is_staff ? 'assistant' : 'user',
          content: row.body,
        })),
      );

      const channel = supabase
        .channel(`support-${id}`)
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'support_messages', filter: `ticket_id=eq.${id}` },
          (payload) => {
            const row = payload.new as { id: string; body: string; is_staff: boolean };
            setSupportMessages((current) => {
              if (current.some((m) => m.id === row.id)) return current;
              return [
                ...current,
                { id: row.id, role: row.is_staff ? 'assistant' : 'user', content: row.body },
              ];
            });
          },
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    };

    let cleanup: (() => void) | undefined;
    loadOrCreateTicket().then((fn) => {
      cleanup = fn;
    });
    return () => {
      active = false;
      cleanup?.();
    };
  }, [open, tab, user]);

  const askAi = async (event: React.FormEvent) => {
    event.preventDefault();
    const prompt = input.trim();
    if (!prompt || busy) return;
    setInput('');
    setMessages((current) => [...current, { role: 'user', content: prompt }]);
    setBusy(true);
    try {
      const richContext = [
        `Current route: ${window.location.pathname}`,
        user ? `User role: ${role}` : 'User: Guest',
        profile?.preferred_track ? `Preferred track: ${profile.preferred_track}` : '',
        profile?.full_name ? `Learner name: ${profile.full_name}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const { data, error } = await supabase.functions.invoke('ai-assistant', {
        body: { mode: 'quick_help', message: prompt, context: richContext },
      });
      if (error) throw error;
      setMessages((current) => [
        ...current,
        { role: 'assistant', content: data?.answer || 'I could not generate a response.' },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: error instanceof Error ? error.message : 'The AI helper is temporarily unavailable.',
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const sendSupport = async (event: React.FormEvent) => {
    event.preventDefault();
    const prompt = input.trim();
    if (!prompt || !ticketId || !user || busy) return;
    setInput('');
    setBusy(true);
    const { data: inserted, error } = await supabase
      .from('support_messages')
      .insert({
        ticket_id: ticketId,
        sender_id: user.id,
        body: prompt,
        is_staff: false,
      })
      .select('id, body, is_staff')
      .single();
    if (error) {
      setSupportMessages((current) => [
        ...current,
        { role: 'assistant', content: `Could not send: ${error.message}` },
      ]);
    } else if (inserted) {
      setSupportMessages((current) =>
        current.some((m) => m.id === inserted.id)
          ? current
          : [...current, { id: inserted.id, role: 'user', content: inserted.body }],
      );
      await supabase
        .from('support_tickets')
        .update({ status: 'open', updated_at: new Date().toISOString() })
        .eq('id', ticketId);
    }
    setBusy(false);
  };

  return (
    <>
      {open && (
        <aside className="fixed right-4 bottom-20 z-50 flex h-[520px] max-h-[calc(100vh-7rem)] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0B1020] shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-300">
                <MessageCircleQuestion className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-white">PcCharm Help</div>
                <div className="font-mono text-[10px] text-emerald-400">AI + live support</div>
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close help">
              <X className="h-4 w-4 text-slate-400" />
            </button>
          </div>
          <div className="grid grid-cols-2 border-b border-slate-800 p-2">
            <button
              type="button"
              onClick={() => setTab('ai')}
              className={`rounded-lg px-3 py-2 text-xs font-semibold ${tab === 'ai' ? 'bg-cyan-500/15 text-cyan-300' : 'text-slate-400'}`}
            >
              <Bot className="mr-1 inline h-3.5 w-3.5" /> AI Quick Help
            </button>
            <button
              type="button"
              onClick={() => setTab('support')}
              className={`rounded-lg px-3 py-2 text-xs font-semibold ${tab === 'support' ? 'bg-cyan-500/15 text-cyan-300' : 'text-slate-400'}`}
            >
              <ShieldCheck className="mr-1 inline h-3.5 w-3.5" /> Live Support
            </button>
          </div>
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {(tab === 'ai' ? messages : supportMessages).map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`max-w-[88%] rounded-2xl px-3 py-2.5 text-xs leading-relaxed ${
                  message.role === 'assistant'
                    ? 'mr-auto rounded-tl-md border border-slate-800 bg-[#111827] text-slate-300'
                    : 'ml-auto rounded-tr-md bg-cyan-500 text-slate-950'
                }`}
              >
                {message.role === 'assistant' ? (
                  <FormattedAiMessage content={message.content} />
                ) : (
                  message.content
                )}
              </div>
            ))}
            {busy && <div className="text-xs text-slate-500">PcCharm is responding...</div>}
            <div ref={bottomRef} />
          </div>
          <form
            onSubmit={tab === 'ai' ? askAi : sendSupport}
            className="flex gap-2 border-t border-slate-800 p-3"
          >
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={tab === 'ai' ? 'Ask PcCharm...' : 'Describe your issue...'}
              className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-xs text-white outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF7E5F] text-[#070A12] disabled:opacity-40"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </aside>
      )}
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="fixed right-4 bottom-4 z-50 flex h-12 items-center gap-2 rounded-full border border-cyan-400/30 bg-[#0E1422] px-4 text-xs font-bold text-white shadow-xl hover:border-cyan-400"
        aria-label="Open PcCharm help"
      >
        {open ? <X className="h-4 w-4" /> : <MessageCircleQuestion className="h-4 w-4 text-cyan-300" />}
        {!open && 'Help'}
      </button>
    </>
  );
};
