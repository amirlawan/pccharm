import React, { useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, FileText } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../features/auth/AuthContext';
import { fetchCategories } from '../../../services/taxonomyService';
import { ModalDialog } from '../../../components/ui/ModalDialog';
import { RichContentEditor } from '../../../components/editor/RichContentEditor';
import type { BlogPost, CategoryItem } from '../../../types/database';

interface PostsPanelProps {
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const PostsPanel: React.FC<PostsPanelProps> = ({ notify }) => {
  const { user, profile } = useAuth();
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [editing, setEditing] = useState<Partial<BlogPost> | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const [cats, res] = await Promise.all([
      fetchCategories(),
      supabase.from('posts').select('*').order('created_at', { ascending: false }),
    ]);
    setCategories(cats);
    if (!res.error && res.data) {
      setPosts(res.data as BlogPost[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing?.title?.trim()) return;
    const slug =
      editing.slug?.trim() ||
      editing.title
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');

    const payload = {
      slug,
      title: editing.title.trim(),
      excerpt: editing.excerpt || '',
      content: editing.content || '',
      content_json: editing.content_json || {},
      category: editing.category || categories[0]?.slug || 'Platform',
      read_time_minutes: editing.read_time_minutes || 5,
      author_id: user?.id,
      author_name: editing.author_name || profile?.full_name || 'PcCharm Editorial',
      status: editing.status || 'published',
      published_at:
        editing.status === 'published' ? editing.published_at || new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    };

    const { error } = editing.id
      ? await supabase.from('posts').update(payload).eq('id', editing.id)
      : await supabase.from('posts').insert([payload]);

    if (error) {
      notify(`Posts table requires V2 DB: ${error.message}`, 'error');
    } else {
      notify(editing.id ? 'Article updated.' : 'Article published.');
      setEditing(null);
      load();
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from('posts').delete().eq('id', id);
    if (error) notify(error.message, 'error');
    else {
      notify('Article removed.');
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-white">
            Engineering Notes CMS
          </h1>
          <p className="text-xs text-slate-400">
            Write and publish dynamic articles directly to the public Blog using the visual editor.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditing({
              title: '',
              slug: '',
              excerpt: '',
              content: '',
              category: categories[0]?.slug || 'Platform',
              read_time_minutes: 5,
              status: 'published',
            })
          }
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7E5F] px-4 py-2 text-xs font-semibold text-[#070A12]"
        >
          <Plus className="h-4 w-4" /> Write Article
        </button>
      </div>

      {loading ? (
        <div className="h-40 animate-pulse rounded-2xl border border-slate-800 bg-[#0E1422]" />
      ) : posts.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0E1422] p-10 text-center text-sm text-slate-400">
          <FileText className="mx-auto mb-3 h-8 w-8 text-slate-600" />
          No CMS articles found in <code>public.posts</code> yet. Click Write Article once your V2 DB is connected.
        </div>
      ) : (
        <div className="space-y-3">
          {posts.map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0E1422] p-5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-display text-base font-bold text-white">{p.title}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase ${
                      p.status === 'published'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {p.status}
                  </span>
                </div>
                <p className="mt-1 line-clamp-1 text-xs text-slate-400">{p.excerpt}</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(p)}
                  className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:text-white"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(p.id)}
                  className="rounded-lg border border-red-500/30 p-1.5 text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ModalDialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit Engineering Note' : 'New Engineering Note'}
        maxWidthClass="max-w-4xl"
      >
        {editing && (
          <form onSubmit={handleSave} className="space-y-4 text-xs">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-slate-400">Article Title</label>
                <input
                  type="text"
                  required
                  value={editing.title || ''}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Category</label>
                <select
                  value={editing.category || ''}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                >
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-slate-400">Short Excerpt</label>
                <input
                  type="text"
                  value={editing.excerpt || ''}
                  onChange={(e) => setEditing({ ...editing, excerpt: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Status</label>
                <select
                  value={editing.status || 'published'}
                  onChange={(e) => setEditing({ ...editing, status: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-slate-400">Article Body (Visual Editor)</label>
              <RichContentEditor
                value={editing.content || ''}
                onChange={(html, json) =>
                  setEditing({ ...editing, content: html, content_json: json })
                }
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#FF7E5F] px-5 py-2 font-semibold text-[#070A12]"
              >
                Save Article
              </button>
            </div>
          </form>
        )}
      </ModalDialog>
    </div>
  );
};
