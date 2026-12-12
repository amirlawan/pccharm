import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Hash,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Send,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../features/auth/AuthContext';
import { FormattedAiMessage } from '../../components/ui/FormattedAiMessage';

interface CommunityChannel {
  id: string;
  slug: string;
  name: string;
  description: string;
  channel_type: string;
}

interface CommunityThread {
  id: string;
  channel_id: string;
  author_id: string;
  title: string;
  body: string;
  status: 'open' | 'answered' | 'resolved' | 'archived';
  is_pinned: boolean;
  upvotes: number;
  created_at: string;
}

interface CommunityReply {
  id: string;
  thread_id: string;
  author_id: string;
  body: string;
  is_accepted: boolean;
  created_at: string;
}

interface AuthorProfile {
  id: string;
  full_name: string | null;
  username: string | null;
  avatar_url: string | null;
  role: string;
}

export const CommunityPage: React.FC = () => {
  const { user, role } = useAuth();
  const isStaff = ['super_admin', 'superadmin', 'main_admin', 'admin', 'moderator', 'content_creator'].includes(
    role
  );

  const [activeLearners, setActiveLearners] = useState<number | null>(null);
  const [channels, setChannels] = useState<CommunityChannel[]>([]);
  const [activeChannelId, setActiveChannelId] = useState('');
  const [threads, setThreads] = useState<CommunityThread[]>([]);
  const [replyCounts, setReplyCounts] = useState<Record<string, number>>({});
  const [votedIds, setVotedIds] = useState<Set<string>>(new Set());
  const [authors, setAuthors] = useState<Record<string, AuthorProfile>>({});
  const [loadingThreads, setLoadingThreads] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'answered' | 'resolved'>('all');

  const [composerOpen, setComposerOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('');
  const [publishing, setPublishing] = useState(false);

  const [selectedThread, setSelectedThread] = useState<CommunityThread | null>(null);
  const [replies, setReplies] = useState<CommunityReply[]>([]);
  const [replyBody, setReplyBody] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const loadAuthors = useCallback(async (userIds: string[]) => {
    const missing = Array.from(new Set(userIds.filter((id) => id && !authors[id])));
    if (missing.length === 0) return;
    const { data, error } = await supabase.rpc('get_community_author_profiles', {
      p_user_ids: missing,
    });
    if (!error && Array.isArray(data)) {
      setAuthors((prev) => {
        const next = { ...prev };
        for (const row of data as AuthorProfile[]) {
          next[row.id] = row;
        }
        return next;
      });
    }
  }, [authors]);

  useEffect(() => {
    supabase.rpc('get_public_platform_stats').then(({ data, error }) => {
      if (!error && data && typeof data.active_learners === 'number') {
        setActiveLearners(data.active_learners);
      }
    });

    supabase
      .from('community_channels')
      .select('id, slug, name, description, channel_type')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .then(({ data }) => {
        const rows = (data || []) as CommunityChannel[];
        setChannels(rows);
        if (rows[0]) setActiveChannelId(rows[0].id);
      });
  }, []);

  const loadChannelThreads = useCallback(async (channelId: string) => {
    if (!channelId) return;
    setLoadingThreads(true);
    const { data } = await supabase
      .from('community_threads')
      .select('id, channel_id, author_id, title, body, status, is_pinned, upvotes, created_at')
      .eq('channel_id', channelId)
      .neq('status', 'archived')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false });

    const list = (data || []) as CommunityThread[];
    setThreads(list);
    setLoadingThreads(false);

    if (list.length > 0) {
      const threadIds = list.map((t) => t.id);
      loadAuthors(list.map((t) => t.author_id));

      const { data: replyRows } = await supabase
        .from('community_replies')
        .select('thread_id')
        .in('thread_id', threadIds)
        .eq('is_deleted', false);

      const counts: Record<string, number> = {};
      for (const r of (replyRows || []) as Array<{ thread_id: string }>) {
        counts[r.thread_id] = (counts[r.thread_id] || 0) + 1;
      }
      setReplyCounts(counts);

      if (user) {
        const { data: votes } = await supabase
          .from('community_thread_votes')
          .select('thread_id')
          .eq('user_id', user.id)
          .in('thread_id', threadIds);
        setVotedIds(new Set(((votes || []) as Array<{ thread_id: string }>).map((v) => v.thread_id)));
      }
    } else {
      setReplyCounts({});
    }
  }, [loadAuthors, user]);

  useEffect(() => {
    if (!activeChannelId) return;
    setSelectedThread(null);
    loadChannelThreads(activeChannelId);
  }, [activeChannelId, loadChannelThreads]);

  const openThread = async (thread: CommunityThread) => {
    setSelectedThread(thread);
    const { data } = await supabase
      .from('community_replies')
      .select('id, thread_id, author_id, body, is_accepted, created_at')
      .eq('thread_id', thread.id)
      .eq('is_deleted', false)
      .order('is_accepted', { ascending: false })
      .order('created_at', { ascending: true });
    const list = (data || []) as CommunityReply[];
    setReplies(list);
    loadAuthors([thread.author_id, ...list.map((r) => r.author_id)]);
  };

  const publishThread = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || !activeChannelId || !newTitle.trim() || !newBody.trim() || publishing) return;
    setPublishing(true);
    const { data: created, error } = await supabase
      .from('community_threads')
      .insert({
        channel_id: activeChannelId,
        author_id: user.id,
        title: newTitle.trim(),
        body: newBody.trim(),
        status: 'open',
      })
      .select('id, channel_id, author_id, title, body, status, is_pinned, upvotes, created_at')
      .single();

    setPublishing(false);
    if (!error && created) {
      setNewTitle('');
      setNewBody('');
      setComposerOpen(false);
      await loadChannelThreads(activeChannelId);
      openThread(created as CommunityThread);
    }
  };

  const handleToggleUpvote = async (threadId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!user) return;
    const { data, error } = await supabase.rpc('toggle_thread_upvote', { p_thread_id: threadId });
    if (!error && data) {
      const { upvoted, upvotes } = data as { upvoted: boolean; upvotes: number };
      setVotedIds((prev) => {
        const next = new Set(prev);
        if (upvoted) next.add(threadId);
        else next.delete(threadId);
        return next;
      });
      setThreads((prev) => prev.map((t) => (t.id === threadId ? { ...t, upvotes } : t)));
      setSelectedThread((prev) => (prev && prev.id === threadId ? { ...prev, upvotes } : prev));
    }
  };

  const submitReply = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || !selectedThread || !replyBody.trim() || sendingReply) return;
    setSendingReply(true);
    const { data: created, error } = await supabase
      .from('community_replies')
      .insert({
        thread_id: selectedThread.id,
        author_id: user.id,
        body: replyBody.trim(),
      })
      .select('id, thread_id, author_id, body, is_accepted, created_at')
      .single();

    setSendingReply(false);
    if (!error && created) {
      setReplyBody('');
      setReplies((prev) => [...prev, created as CommunityReply]);
      setReplyCounts((prev) => ({
        ...prev,
        [selectedThread.id]: (prev[selectedThread.id] || 0) + 1,
      }));
      loadAuthors([user.id]);
    }
  };

  const acceptReply = async (replyId: string) => {
    if (!selectedThread) return;
    await supabase
      .from('community_replies')
      .update({ is_accepted: false })
      .eq('thread_id', selectedThread.id);
    await supabase.from('community_replies').update({ is_accepted: true }).eq('id', replyId);
    await supabase
      .from('community_threads')
      .update({ status: 'answered', updated_at: new Date().toISOString() })
      .eq('id', selectedThread.id);

    setReplies((prev) => prev.map((r) => ({ ...r, is_accepted: r.id === replyId })));
    setSelectedThread((prev) => (prev ? { ...prev, status: 'answered' } : prev));
    setThreads((prev) =>
      prev.map((t) => (t.id === selectedThread.id ? { ...t, status: 'answered' } : t))
    );
  };

  const togglePinThread = async (thread: CommunityThread) => {
    const nextPinned = !thread.is_pinned;
    const { error } = await supabase
      .from('community_threads')
      .update({ is_pinned: nextPinned })
      .eq('id', thread.id);
    if (!error) {
      setSelectedThread((prev) => (prev && prev.id === thread.id ? { ...prev, is_pinned: nextPinned } : prev));
      loadChannelThreads(activeChannelId);
    }
  };

  const deleteThread = async (threadId: string) => {
    const { error } = await supabase.from('community_threads').delete().eq('id', threadId);
    if (!error) {
      setSelectedThread(null);
      loadChannelThreads(activeChannelId);
    }
  };

  const deleteReply = async (replyId: string) => {
    const { error } = await supabase.from('community_replies').delete().eq('id', replyId);
    if (!error && selectedThread) {
      setReplies((prev) => prev.filter((r) => r.id !== replyId));
      setReplyCounts((prev) => ({
        ...prev,
        [selectedThread.id]: Math.max(0, (prev[selectedThread.id] || 1) - 1),
      }));
    }
  };

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return threads.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.body.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [threads, search, statusFilter]);

  const activeChannel = channels.find((c) => c.id === activeChannelId);

  const renderAuthor = (authorId: string) => {
    const a = authors[authorId];
    const name = a?.full_name || (a?.username ? `@${a.username}` : 'Builder');
    const staffRole = a?.role && a.role !== 'learner';
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
        {a?.avatar_url ? (
          <img src={a.avatar_url} alt={name} className="h-5 w-5 rounded-full object-cover" />
        ) : (
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-800 font-mono text-[10px] font-bold text-cyan-300">
            {name.charAt(0).toUpperCase()}
          </span>
        )}
        <span className="font-medium text-white">{name}</span>
        {staffRole && (
          <span className="inline-flex items-center gap-0.5 rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[9px] text-cyan-300 uppercase">
            <Shield className="h-2.5 w-2.5" /> Staff
          </span>
        )}
      </span>
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Compact Hub Header */}
      <div className="flex flex-col gap-4 rounded-3xl border border-slate-800 bg-[#0E1422] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 font-mono text-[11px] font-semibold text-cyan-300">
            <Users className="h-3.5 w-3.5" />
            {activeLearners !== null
              ? `${activeLearners.toLocaleString()} Builders in Network`
              : 'PcCharm Community Spaces'}
          </div>
          <h1 className="mt-3 font-display text-2xl font-extrabold text-white sm:text-3xl">
            Cohort Discussions &amp; Peer Q&amp;A
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Ask lesson questions, share project builds, and get verified answers from peers &amp; mentors.
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {user ? (
            <button
              type="button"
              onClick={() => {
                setSelectedThread(null);
                setComposerOpen((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7E5F] px-4 py-2.5 text-xs font-bold text-[#070A12]"
            >
              <Plus className="h-4 w-4" /> New Thread
            </button>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7E5F] px-4 py-2.5 text-xs font-bold text-[#070A12]"
            >
              Sign in to Post
            </Link>
          )}
          <Link
            to="/academy"
            className="rounded-xl border border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:text-white"
          >
            Browse Academy
          </Link>
        </div>
      </div>

      {/* Main Community Workspace */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        {/* Channel Sidebar */}
        <aside className="h-fit rounded-2xl border border-slate-800 bg-[#0E1422] p-3">
          <div className="px-2.5 py-2 font-mono text-[10px] font-semibold tracking-widest text-slate-500 uppercase">
            Channels
          </div>
          {channels.length === 0 ? (
            <p className="px-2.5 py-4 text-xs text-slate-500">No channels configured yet.</p>
          ) : (
            <div className="space-y-1">
              {channels.map((channel) => (
                <button
                  key={channel.id}
                  type="button"
                  onClick={() => setActiveChannelId(channel.id)}
                  className={`flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                    activeChannelId === channel.id
                      ? 'bg-cyan-500/15 text-cyan-300'
                      : 'text-slate-400 hover:bg-slate-800/60 hover:text-white'
                  }`}
                >
                  <Hash className="h-3.5 w-3.5 shrink-0 opacity-75" />
                  <span className="truncate">{channel.name}</span>
                </button>
              ))}
            </div>
          )}
        </aside>

        {/* Thread Feed OR Thread Detail */}
        <section className="min-w-0 rounded-2xl border border-slate-800 bg-[#0E1422] p-5 sm:p-6">
          {selectedThread ? (
            /* THREAD DETAIL VIEW */
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <button
                  type="button"
                  onClick={() => setSelectedThread(null)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Back to #{activeChannel?.name || 'channel'}
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!user}
                    onClick={() => handleToggleUpvote(selectedThread.id)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-mono text-xs font-semibold transition ${
                      votedIds.has(selectedThread.id)
                        ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-300'
                        : 'border-slate-700 bg-[#070A12] text-slate-300 hover:text-white'
                    }`}
                  >
                    <ArrowUp className="h-3.5 w-3.5" /> {selectedThread.upvotes}
                  </button>

                  {isStaff && (
                    <button
                      type="button"
                      onClick={() => togglePinThread(selectedThread)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs ${
                        selectedThread.is_pinned
                          ? 'border-amber-400/40 bg-amber-500/10 text-amber-300'
                          : 'border-slate-700 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Pin className="h-3.5 w-3.5" /> {selectedThread.is_pinned ? 'Pinned' : 'Pin'}
                    </button>
                  )}

                  {(isStaff || user?.id === selectedThread.author_id) && (
                    <button
                      type="button"
                      onClick={() => deleteThread(selectedThread.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 px-2.5 py-1.5 text-xs text-red-400 hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-5">
                <div className="flex flex-wrap items-center gap-2">
                  {selectedThread.is_pinned && (
                    <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                      PINNED
                    </span>
                  )}
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      selectedThread.status === 'answered' || selectedThread.status === 'resolved'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {selectedThread.status}
                  </span>
                </div>

                <h2 className="mt-2 font-display text-xl font-bold text-white sm:text-2xl">
                  {selectedThread.title}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                  {renderAuthor(selectedThread.author_id)}
                  <span>· {new Date(selectedThread.created_at).toLocaleString()}</span>
                </div>

                <div className="mt-5 rounded-2xl border border-slate-800 bg-[#070A12] p-5">
                  <FormattedAiMessage content={selectedThread.body} className="text-sm" />
                </div>
              </div>

              {/* Replies */}
              <div className="mt-7 border-t border-slate-800 pt-5">
                <h3 className="font-display text-sm font-bold text-white">
                  Replies ({replies.length})
                </h3>

                <div className="mt-4 space-y-3">
                  {replies.map((reply) => (
                    <div
                      key={reply.id}
                      className={`rounded-2xl border p-4 ${
                        reply.is_accepted
                          ? 'border-emerald-500/40 bg-emerald-500/5'
                          : 'border-slate-800 bg-[#070A12]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 text-xs text-slate-500">
                          {renderAuthor(reply.author_id)}
                          <span>· {new Date(reply.created_at).toLocaleString()}</span>
                          {reply.is_accepted && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" /> Accepted Answer
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-xs">
                          {(isStaff || user?.id === selectedThread.author_id) && !reply.is_accepted && (
                            <button
                              type="button"
                              onClick={() => acceptReply(reply.id)}
                              className="rounded-lg border border-emerald-500/30 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/10"
                            >
                              Mark Accepted
                            </button>
                          )}
                          {(isStaff || user?.id === reply.author_id) && (
                            <button
                              type="button"
                              onClick={() => deleteReply(reply.id)}
                              className="rounded-lg border border-red-500/20 p-1 text-red-400 hover:bg-red-500/10"
                              title="Delete reply"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="mt-3">
                        <FormattedAiMessage content={reply.body} />
                      </div>
                    </div>
                  ))}
                  {replies.length === 0 && (
                    <p className="py-4 text-xs text-slate-500">
                      No replies yet. Be the first to help or share feedback.
                    </p>
                  )}
                </div>

                {user ? (
                  <form onSubmit={submitReply} className="mt-5 space-y-3">
                    <textarea
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      rows={3}
                      placeholder="Write a helpful reply (Markdown & code blocks supported)..."
                      className="w-full rounded-xl border border-slate-700 bg-[#070A12] p-3.5 text-sm text-white outline-none focus:border-cyan-400"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={sendingReply || !replyBody.trim()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 disabled:opacity-40"
                      >
                        <Send className="h-3.5 w-3.5" /> {sendingReply ? 'Posting...' : 'Post Reply'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="mt-5 rounded-xl border border-slate-800 bg-[#070A12] p-4 text-center text-xs text-slate-400">
                    <Link to="/login" className="font-semibold text-cyan-300 underline">
                      Sign in
                    </Link>{' '}
                    to reply to this thread.
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* THREAD FEED VIEW */
            <div>
              <div className="flex flex-col gap-3 border-b border-slate-800 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    # {activeChannel?.name || 'community'}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {activeChannel?.description || 'Select a channel to browse discussions.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search threads..."
                      className="w-44 rounded-lg border border-slate-700 bg-[#070A12] py-1.5 pr-2.5 pl-8 text-xs text-white outline-none focus:border-cyan-400"
                    />
                  </div>
                  <select
                    aria-label="Filter thread status"
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as 'all' | 'open' | 'answered' | 'resolved')
                    }
                    className="rounded-lg border border-slate-700 bg-[#070A12] px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    <option value="all">All Status</option>
                    <option value="open">Open</option>
                    <option value="answered">Answered</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>
              </div>

              {composerOpen && user && (
                <form
                  onSubmit={publishThread}
                  className="mt-4 grid gap-3 rounded-xl border border-slate-700 bg-[#070A12] p-4"
                >
                  <input
                    value={newTitle}
                    onChange={(event) => setNewTitle(event.target.value)}
                    placeholder="Thread title (e.g., Need help with PGlite JOIN query)"
                    className="rounded-lg border border-slate-700 bg-[#0E1422] px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                  />
                  <textarea
                    value={newBody}
                    onChange={(event) => setNewBody(event.target.value)}
                    rows={4}
                    placeholder="Share context, code blocks (```js), or your question..."
                    className="rounded-lg border border-slate-700 bg-[#0E1422] px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setComposerOpen(false)}
                      className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={publishing || !newTitle.trim() || !newBody.trim()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 disabled:opacity-40"
                    >
                      <Send className="h-3.5 w-3.5" /> {publishing ? 'Publishing...' : 'Publish Thread'}
                    </button>
                  </div>
                </form>
              )}

              <div className="mt-4 space-y-3">
                {loadingThreads ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-24 animate-pulse rounded-xl bg-[#070A12]" />
                    ))}
                  </div>
                ) : filteredThreads.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-800 px-5 py-12 text-center">
                    <MessageSquare className="mx-auto h-6 w-6 text-slate-600" />
                    <p className="mt-2 text-xs text-slate-400">
                      No discussions match this filter yet. Start the conversation!
                    </p>
                  </div>
                ) : (
                  filteredThreads.map((thread) => (
                    <article
                      key={thread.id}
                      onClick={() => openThread(thread)}
                      className="cursor-pointer rounded-xl border border-slate-800 bg-[#070A12] p-4 transition hover:border-slate-600"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {thread.is_pinned && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                                <Pin className="h-2.5 w-2.5" /> Pinned
                              </span>
                            )}
                            <span
                              className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                                thread.status === 'answered' || thread.status === 'resolved'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {thread.status}
                            </span>
                            <h3 className="truncate text-sm font-bold text-white">{thread.title}</h3>
                          </div>
                          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-400">
                            {thread.body}
                          </p>
                          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                            {renderAuthor(thread.author_id)}
                            <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                              <MessageSquare className="h-3 w-3" /> {replyCounts[thread.id] || 0}
                            </span>
                            <span className="font-mono text-[11px]">
                              {new Date(thread.created_at).toLocaleDateString()}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => handleToggleUpvote(thread.id, e)}
                          className={`flex shrink-0 flex-col items-center rounded-xl border px-3 py-2 font-mono text-xs font-bold transition ${
                            votedIds.has(thread.id)
                              ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-300'
                              : 'border-slate-800 bg-[#0E1422] text-slate-300 hover:border-slate-600'
                          }`}
                          title={user ? 'Upvote thread' : 'Sign in to upvote'}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                          <span>{thread.upvotes}</span>
                        </button>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
