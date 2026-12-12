import React, { useEffect, useMemo, useState } from 'react';
import { LifeBuoy, Bell, Send, Trash2, CheckCircle2, RefreshCw } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../features/auth/AuthContext';
import type { NotificationItem } from '../../../types/database';

interface InboxPanelProps {
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

interface SupportTicketRow {
  id: string;
  user_id: string;
  subject: string;
  status: 'open' | 'waiting' | 'resolved' | 'closed';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  created_at: string;
  updated_at: string;
  learner_name?: string;
  learner_email?: string;
}

interface SupportMessageRow {
  id: string;
  body: string;
  is_staff: boolean;
  created_at: string;
}

export const InboxPanel: React.FC<InboxPanelProps> = ({ notify }) => {
  const { user } = useAuth();
  const [subTab, setSubTab] = useState<'support' | 'notifications'>('support');

  // Support tickets state
  const [supportTickets, setSupportTickets] = useState<SupportTicketRow[]>([]);
  const [ticketFilter, setTicketFilter] = useState<'active' | 'all'>('active');
  const [selectedTicketId, setSelectedTicketId] = useState('');
  const [supportMessages, setSupportMessages] = useState<SupportMessageRow[]>([]);
  const [supportReply, setSupportReply] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  // Broadcast notifications state
  const [sent, setSent] = useState<NotificationItem[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [targetType, setTargetType] = useState<'all' | 'specific'>('all');
  const [targetEmail, setTargetEmail] = useState('');
  const [sending, setSending] = useState(false);

  const loadNotifications = async () => {
    const { data } = await supabase
      .from('notifications')
      .select('*, notification_reads(id)')
      .order('created_at', { ascending: false });
    setSent(
      ((data as NotificationItem[]) || []).map((n) => ({
        ...n,
        readCount: n.notification_reads?.length || 0,
      }))
    );
  };

  const loadSupport = async () => {
    const { data, error } = await supabase
      .from('support_tickets')
      .select('id, user_id, subject, status, priority, created_at, updated_at')
      .order('updated_at', { ascending: false });

    if (error) {
      notify(error.message, 'error');
      return;
    }

    const tickets = (data || []) as SupportTicketRow[];
    const userIds = Array.from(new Set(tickets.map((t) => t.user_id).filter(Boolean)));
    const profileMap = new Map<string, { full_name: string | null; email: string | null }>();

    if (userIds.length > 0) {
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .in('id', userIds);
      for (const p of (profilesData || []) as Array<{ id: string; full_name: string | null; email: string | null }>) {
        profileMap.set(p.id, { full_name: p.full_name, email: p.email });
      }
    }

    const enriched = tickets.map((t) => {
      const prof = profileMap.get(t.user_id);
      return {
        ...t,
        learner_name: prof?.full_name || undefined,
        learner_email: prof?.email || undefined,
      };
    });

    setSupportTickets(enriched);
    if (!selectedTicketId && enriched.length > 0) {
      const firstOpen = enriched.find((t) => t.status === 'open' || t.status === 'waiting') || enriched[0];
      openTicket(firstOpen.id);
    }
  };

  useEffect(() => {
    loadNotifications();
    loadSupport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openTicket = async (id: string) => {
    setSelectedTicketId(id);
    const { data, error } = await supabase
      .from('support_messages')
      .select('id, body, is_staff, created_at')
      .eq('ticket_id', id)
      .order('created_at', { ascending: true });
    if (error) {
      notify(error.message, 'error');
      return;
    }
    setSupportMessages((data || []) as SupportMessageRow[]);
  };

  const sendSupportReply = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedTicketId || !user || !supportReply.trim() || sendingReply) return;
    setSendingReply(true);
    const bodyText = supportReply.trim();
    const { data: inserted, error } = await supabase
      .from('support_messages')
      .insert({
        ticket_id: selectedTicketId,
        sender_id: user.id,
        body: bodyText,
        is_staff: true,
      })
      .select('id, body, is_staff, created_at')
      .single();

    if (error) {
      notify(error.message, 'error');
      setSendingReply(false);
      return;
    }

    await supabase
      .from('support_tickets')
      .update({ status: 'waiting', updated_at: new Date().toISOString(), assigned_to: user.id })
      .eq('id', selectedTicketId);

    setSupportReply('');
    if (inserted) {
      setSupportMessages((prev) => [...prev, inserted as SupportMessageRow]);
    }
    setSupportTickets((prev) =>
      prev.map((t) =>
        t.id === selectedTicketId ? { ...t, status: 'waiting', updated_at: new Date().toISOString() } : t
      )
    );
    setSendingReply(false);
    notify('Reply sent to learner.');
  };

  const updateTicketStatus = async (status: SupportTicketRow['status']) => {
    if (!selectedTicketId) return;
    const { error } = await supabase
      .from('support_tickets')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', selectedTicketId);
    if (error) {
      notify(error.message, 'error');
    } else {
      setSupportTickets((prev) =>
        prev.map((t) => (t.id === selectedTicketId ? { ...t, status } : t))
      );
      notify(`Ticket marked as ${status}.`);
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setSending(true);

    let targetValue: string | null = null;
    if (targetType === 'specific') {
      const { data: u } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', targetEmail.trim())
        .single();
      if (!u) {
        notify('No user profile found for that email.', 'error');
        setSending(false);
        return;
      }
      targetValue = u.id;
    }

    const { error } = await supabase.from('notifications').insert([
      {
        title: title.trim(),
        body: body.trim(),
        type: 'info',
        target_type: targetType,
        target_value: targetValue,
        sender_id: user?.id,
      },
    ]);

    setSending(false);
    if (error) notify(error.message, 'error');
    else {
      notify('Notification dispatched.');
      setTitle('');
      setBody('');
      setTargetEmail('');
      loadNotifications();
    }
  };

  const handleDeleteNotification = async (id: string) => {
    const { error } = await supabase.from('notifications').delete().eq('id', id);
    if (error) notify(error.message, 'error');
    else {
      notify('Notification deleted.');
      loadNotifications();
    }
  };

  const visibleTickets = useMemo(() => {
    if (ticketFilter === 'all') return supportTickets;
    return supportTickets.filter((t) => t.status === 'open' || t.status === 'waiting');
  }, [supportTickets, ticketFilter]);

  const openCount = useMemo(
    () => supportTickets.filter((t) => t.status === 'open' || t.status === 'waiting').length,
    [supportTickets]
  );

  const activeTicket = supportTickets.find((t) => t.id === selectedTicketId) || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">Inbox &amp; Live Support</h1>
          <p className="text-xs text-slate-400">
            Reply to learner feedback &amp; support tickets, or dispatch platform notifications.
          </p>
        </div>

        <div className="flex rounded-xl border border-slate-800 bg-[#0B1020] p-1 text-xs">
          <button
            type="button"
            onClick={() => setSubTab('support')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-semibold transition ${
              subTab === 'support' ? 'bg-cyan-500/15 text-cyan-300' : 'text-slate-400 hover:text-white'
            }`}
          >
            <LifeBuoy className="h-3.5 w-3.5" /> Live Support ({openCount})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('notifications')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 font-semibold transition ${
              subTab === 'notifications'
                ? 'bg-cyan-500/15 text-cyan-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Bell className="h-3.5 w-3.5" /> Broadcasts ({sent.length})
          </button>
        </div>
      </div>

      {subTab === 'support' ? (
        <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          {/* Ticket List */}
          <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-4">
            <div className="flex items-center justify-between gap-2 pb-3">
              <div className="flex gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setTicketFilter('active')}
                  className={`rounded-lg px-2.5 py-1 font-semibold ${
                    ticketFilter === 'active'
                      ? 'bg-[#FF7E5F] text-[#070A12]'
                      : 'bg-[#070A12] text-slate-400 hover:text-white'
                  }`}
                >
                  Active ({openCount})
                </button>
                <button
                  type="button"
                  onClick={() => setTicketFilter('all')}
                  className={`rounded-lg px-2.5 py-1 font-semibold ${
                    ticketFilter === 'all'
                      ? 'bg-[#FF7E5F] text-[#070A12]'
                      : 'bg-[#070A12] text-slate-400 hover:text-white'
                  }`}
                >
                  All ({supportTickets.length})
                </button>
              </div>
              <button
                type="button"
                onClick={loadSupport}
                className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white"
                title="Refresh tickets"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="max-h-[460px] space-y-2 overflow-y-auto">
              {visibleTickets.map((ticket) => (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => openTicket(ticket.id)}
                  className={`w-full rounded-xl border p-3 text-left text-xs transition ${
                    selectedTicketId === ticket.id
                      ? 'border-cyan-500/50 bg-cyan-500/10'
                      : 'border-slate-800 bg-[#070A12] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-white">{ticket.subject}</span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] uppercase ${
                        ticket.status === 'open'
                          ? 'bg-[#FF7E5F]/20 text-[#FF7E5F]'
                          : ticket.status === 'waiting'
                            ? 'bg-cyan-500/20 text-cyan-300'
                            : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {ticket.status}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-[11px] text-slate-400">
                    {ticket.learner_name || ticket.learner_email || ticket.user_id.slice(0, 8)}
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-slate-500">
                    {ticket.priority} · {new Date(ticket.updated_at).toLocaleString()}
                  </div>
                </button>
              ))}
              {visibleTickets.length === 0 && (
                <p className="py-10 text-center text-xs text-slate-500">
                  No support tickets in this view.
                </p>
              )}
            </div>
          </div>

          {/* Conversation Pane */}
          <div className="flex min-h-[480px] flex-col rounded-2xl border border-slate-800 bg-[#0E1422] p-5">
            {activeTicket ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <h2 className="font-display text-base font-bold text-white">
                      {activeTicket.subject}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      From: {activeTicket.learner_name || 'Learner'}{' '}
                      {activeTicket.learner_email ? `(${activeTicket.learner_email})` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <select
                      aria-label="Ticket status"
                      value={activeTicket.status}
                      onChange={(e) =>
                        updateTicketStatus(e.target.value as SupportTicketRow['status'])
                      }
                      className="rounded-lg border border-slate-700 bg-[#070A12] px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="open">Open</option>
                      <option value="waiting">Waiting on Learner</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                    {activeTicket.status !== 'resolved' && (
                      <button
                        type="button"
                        onClick={() => updateTicketStatus('resolved')}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-300"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Resolve
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto py-4">
                  {supportMessages.length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-500">
                      No messages in this ticket yet.
                    </p>
                  ) : (
                    supportMessages.map((message) => (
                      <div
                        key={message.id}
                        className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                          message.is_staff
                            ? 'ml-auto rounded-tr-sm bg-cyan-500 text-slate-950'
                            : 'mr-auto rounded-tl-sm border border-slate-800 bg-[#070A12] text-slate-200'
                        }`}
                      >
                        <div className="whitespace-pre-wrap">{message.body}</div>
                        <div
                          className={`mt-1 font-mono text-[9px] ${
                            message.is_staff ? 'text-slate-900/75' : 'text-slate-500'
                          }`}
                        >
                          {message.is_staff ? 'Staff' : 'Learner'} ·{' '}
                          {new Date(message.created_at).toLocaleTimeString()}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <form
                  onSubmit={sendSupportReply}
                  className="flex gap-2 border-t border-slate-800 pt-4"
                >
                  <input
                    value={supportReply}
                    onChange={(event) => setSupportReply(event.target.value)}
                    placeholder="Write a reply to the learner..."
                    className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-[#070A12] px-3.5 py-2.5 text-xs text-white outline-none focus:border-cyan-400"
                  />
                  <button
                    type="submit"
                    disabled={sendingReply || !supportReply.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7E5F] px-4 py-2 text-xs font-bold text-[#070A12] disabled:opacity-40"
                  >
                    <Send className="h-3.5 w-3.5" /> {sendingReply ? 'Sending...' : 'Reply'}
                  </button>
                </form>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center text-xs text-slate-500">
                Select a support ticket on the left to view and reply.
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleSendNotification}
            className="space-y-4 rounded-2xl border border-slate-800 bg-[#0E1422] p-6 text-xs"
          >
            <h2 className="font-display text-base font-bold text-white">Compose Broadcast</h2>
            <div>
              <label className="mb-1 block text-slate-400">Audience</label>
              <select
                value={targetType}
                onChange={(e) => setTargetType(e.target.value as 'all' | 'specific')}
                className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
              >
                <option value="all">All Learners</option>
                <option value="specific">Specific User (by email)</option>
              </select>
            </div>
            {targetType === 'specific' && (
              <input
                type="email"
                required
                value={targetEmail}
                onChange={(e) => setTargetEmail(e.target.value)}
                placeholder="learner@example.com"
                className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
              />
            )}
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Subject"
              className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
            />
            <textarea
              required
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Message body..."
              className="w-full rounded-xl border border-slate-700 bg-[#070A12] p-3 text-white"
            />
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7E5F] px-5 py-2.5 font-semibold text-[#070A12]"
            >
              <Send className="h-3.5 w-3.5" /> {sending ? 'Sending...' : 'Dispatch Notification'}
            </button>
          </form>

          <div className="space-y-3 rounded-2xl border border-slate-800 bg-[#0E1422] p-6">
            <h2 className="font-display text-base font-bold text-white">
              Sent History ({sent.length})
            </h2>
            <div className="max-h-96 space-y-2.5 overflow-y-auto">
              {sent.map((n) => (
                <div
                  key={n.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-[#070A12] p-3.5 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">{n.title}</div>
                    <div className="mt-1 text-slate-400">{n.body}</div>
                    <div className="mt-1.5 font-mono text-[10px] text-cyan-300">
                      Target: {n.target_type} · Reads: {n.readCount || 0}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteNotification(n.id)}
                    className="rounded-lg border border-red-500/30 p-1.5 text-red-400"
                    title="Delete notification"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {sent.length === 0 && (
                <p className="py-8 text-center text-xs text-slate-500">
                  No broadcast notifications dispatched yet.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
