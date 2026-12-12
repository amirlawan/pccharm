import React, { useEffect, useState } from 'react';
import { Plus, Trash2, FolderKanban, Tag } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { fetchCategories, fetchTags } from '../../../services/taxonomyService';
import type { CategoryItem, TagItem } from '../../../types/database';

interface TaxonomyPanelProps {
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const TaxonomyPanel: React.FC<TaxonomyPanelProps> = ({ notify }) => {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [tags, setTags] = useState<TagItem[]>([]);
  const [catName, setCatName] = useState('');
  const [catScope, setCatScope] = useState<'all' | 'course' | 'post'>('all');
  const [tagName, setTagName] = useState('');
  const [tagColor, setTagColor] = useState('#22D3EE');

  const load = async () => {
    const [cats, tgs] = await Promise.all([fetchCategories(), fetchTags()]);
    setCategories(cats);
    setTags(tgs);
  };

  useEffect(() => {
    load();
  }, []);

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    const slug = catName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const { error } = await supabase.from('categories').insert([
      {
        slug,
        name: catName.trim(),
        scope: catScope,
        sort_order: categories.length + 1,
      },
    ]);
    if (error) {
      notify(`Categories table requires V2 DB: ${error.message}`, 'info');
    } else {
      notify('Category created.');
      setCatName('');
      load();
    }
  };

  const deleteCategory = async (slug: string) => {
    const { error } = await supabase.from('categories').delete().eq('slug', slug);
    if (error) notify(error.message, 'error');
    else {
      notify('Category deleted.');
      load();
    }
  };

  const addTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tagName.trim()) return;
    const slug = tagName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const { error } = await supabase.from('tags').insert([
      { slug, name: tagName.trim(), color: tagColor },
    ]);
    if (error) {
      notify(`Tags table requires V2 DB: ${error.message}`, 'info');
    } else {
      notify('Tag created.');
      setTagName('');
      load();
    }
  };

  const deleteTag = async (id: string) => {
    const { error } = await supabase.from('tags').delete().eq('id', id);
    if (error) notify(error.message, 'error');
    else {
      notify('Tag removed.');
      load();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-white">Categories &amp; Tags</h1>
        <p className="text-xs text-slate-400">
          Manage taxonomy dropdowns and tag chips used across Courses, Lessons, and Engineering Notes.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Categories */}
        <div className="space-y-4 rounded-2xl border border-slate-800 bg-[#0E1422] p-6">
          <div className="flex items-center gap-2">
            <FolderKanban className="h-4 w-4 text-[#FF7E5F]" />
            <h2 className="font-display text-base font-bold text-white">Categories</h2>
          </div>

          <form onSubmit={addCategory} className="flex flex-wrap gap-2 text-xs">
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="New category name..."
              className="min-w-[160px] flex-1 rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
            />
            <select
              value={catScope}
              onChange={(e) => setCatScope(e.target.value as 'all' | 'course' | 'post')}
              className="rounded-xl border border-slate-700 bg-[#070A12] px-2.5 py-2 text-white"
            >
              <option value="all">All</option>
              <option value="course">Courses</option>
              <option value="post">Notes</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-[#FF7E5F] px-3.5 py-2 font-semibold text-[#070A12]"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </form>

          <div className="space-y-2">
            {categories.map((cat) => (
              <div
                key={cat.slug}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#070A12] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <span className="font-semibold text-white">{cat.name}</span>
                  <span className="ml-2 font-mono text-[10px] text-slate-500">/{cat.slug}</span>
                </div>
                {cat.id && (
                  <button
                    type="button"
                    onClick={() => deleteCategory(cat.slug)}
                    className="rounded-lg border border-red-500/30 p-1 text-red-400 hover:bg-red-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Tags */}
        <div className="space-y-4 rounded-2xl border border-slate-800 bg-[#0E1422] p-6">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-cyan-400" />
            <h2 className="font-display text-base font-bold text-white">Skill &amp; Topic Tags</h2>
          </div>

          <form onSubmit={addTag} className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="text"
              required
              value={tagName}
              onChange={(e) => setTagName(e.target.value)}
              placeholder="New tag e.g. Zero Trust"
              className="min-w-[160px] flex-1 rounded-xl border border-slate-700 bg-[#070A12] px-3 py-2 text-white"
            />
            <input
              type="color"
              aria-label="Tag color"
              value={tagColor}
              onChange={(e) => setTagColor(e.target.value)}
              className="h-9 w-11 cursor-pointer rounded-lg border border-slate-700 bg-[#070A12] p-0.5"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-cyan-400 px-3.5 py-2 font-semibold text-[#070A12]"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {tags.map((tg) => (
              <div
                key={tg.id}
                className="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-[#070A12] px-3 py-1.5 text-xs"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: tg.color || '#22D3EE' }}
                />
                <span className="font-medium text-slate-200">{tg.name}</span>
                {!tg.id.startsWith('tag-') && (
                  <button
                    type="button"
                    onClick={() => deleteTag(tg.id)}
                    className="text-slate-500 hover:text-red-400"
                    aria-label={`Remove ${tg.name}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
