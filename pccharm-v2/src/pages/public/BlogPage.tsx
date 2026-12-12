import React, { useEffect, useMemo, useState } from 'react';
import { Search, Clock, BookOpen, FileText } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { sanitizeLessonHtml } from '../../lib/sanitize';
import { ModalDialog } from '../../components/ui/ModalDialog';
import type { BlogPost } from '../../types/database';

export const BlogPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [activePost, setActivePost] = useState<BlogPost | null>(null);

  useEffect(() => {
    supabase
      .from('posts')
      .select('*')
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .then(({ data, error }) => {
        if (!error && data) {
          setPosts(data as BlogPost[]);
        }
        setLoading(false);
      });
  }, []);

  const categories = useMemo(
    () => [
      'All',
      ...Array.from(
        new Set(posts.map((p) => p.category || 'Engineering').filter(Boolean))
      ),
    ],
    [posts]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      const cat = p.category || 'Engineering';
      const catMatch = category === 'All' || cat === category;
      const qMatch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        (p.excerpt || '').toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q);
      return catMatch && qMatch;
    });
  }, [posts, search, category]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-6 border-b border-slate-800 pb-8 md:flex-row md:items-end">
        <div>
          <p className="font-mono text-xs font-semibold tracking-widest text-cyan-400 uppercase">
            Engineering Notes &amp; Dispatches
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-white sm:text-4xl">
            The PcCharm Technical Journal
          </h1>
          <p className="mt-2 max-w-xl text-sm text-slate-400">
            Live architecture deep-dives, cybersecurity lab notes, and platform dispatches authored by PcCharm creators.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter articles..."
            className="w-full rounded-xl border border-slate-800 bg-[#0E1422] py-2 pr-4 pl-10 text-sm text-white placeholder-slate-500 outline-none focus:border-[#22D3EE]"
          />
        </div>
      </div>

      {categories.length > 1 && (
        <div className="mt-6 flex flex-wrap gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                category === cat
                  ? 'border-[#FF7E5F] bg-[#FF7E5F] text-[#070A12]'
                  : 'border-slate-800 bg-[#0E1422] text-slate-400 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-52 animate-pulse rounded-2xl border border-slate-800 bg-[#0E1422]" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-slate-800 bg-[#0E1422] p-12 text-center text-sm text-slate-400">
          <FileText className="mx-auto mb-3 h-8 w-8 text-slate-600" />
          {posts.length === 0
            ? 'No engineering notes have been published yet. Content Creators and Admins can publish articles from Control → Engineering Notes.'
            : `No articles match "${search}".`}
        </div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {filtered.map((article) => (
            <article
              key={article.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0E1422] p-6 transition hover:border-cyan-500/40"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-cyan-300">
                    {article.category || 'Engineering'}
                  </span>
                  <span className="flex items-center gap-1 font-mono text-slate-400">
                    <Clock className="h-3.5 w-3.5" /> {article.read_time_minutes || 5} min read
                  </span>
                </div>
                <h2 className="mt-4 font-display text-xl font-bold text-white">{article.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  {article.excerpt || 'Click below to read the full technical dispatch.'}
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-800 pt-4">
                <div className="text-xs text-slate-400">
                  <span className="font-semibold text-slate-200">
                    {article.author_name || 'PcCharm Editorial'}
                  </span>{' '}
                  ·{' '}
                  {article.published_at
                    ? new Date(article.published_at).toLocaleDateString()
                    : 'Recent'}
                </div>
                <button
                  type="button"
                  onClick={() => setActivePost(article)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FF7E5F] hover:underline"
                >
                  <BookOpen className="h-3.5 w-3.5" /> Read Article
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <ModalDialog
        open={Boolean(activePost)}
        onClose={() => setActivePost(null)}
        title={activePost?.title || ''}
        subtitle={
          activePost
            ? `${activePost.category || 'Engineering'} · ${activePost.author_name || 'PcCharm'} · ${
                activePost.read_time_minutes || 5
              } min read`
            : undefined
        }
        maxWidthClass="max-w-3xl"
      >
        {activePost && (
          <div
            className="studio-prose text-sm leading-relaxed text-slate-300"
            dangerouslySetInnerHTML={{ __html: sanitizeLessonHtml(activePost.content) }}
          />
        )}
      </ModalDialog>
    </div>
  );
};
