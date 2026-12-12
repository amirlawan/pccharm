import { supabase } from '../lib/supabase';
import type { CategoryItem, TagItem } from '../types/database';

export const DEFAULT_CATEGORIES: CategoryItem[] = [
  { slug: 'web-development', name: 'Programming & Web Dev', scope: 'all', sort_order: 1 },
  { slug: 'cybersecurity', name: 'Cybersecurity & SecLab', scope: 'all', sort_order: 2 },
  { slug: 'ai-data', name: 'AI & Data Science', scope: 'all', sort_order: 3 },
  { slug: 'data-management', name: 'Data & Databases', scope: 'all', sort_order: 4 },
  { slug: 'os-networking', name: 'OS & Networking', scope: 'all', sort_order: 5 },
  { slug: 'cloud-devops', name: 'Cloud & DevOps', scope: 'all', sort_order: 6 },
  { slug: 'career', name: 'Career & Delivery', scope: 'all', sort_order: 7 },
  { slug: 'Platform', name: 'Platform & Engineering', scope: 'post', sort_order: 8 },
];

export const DEFAULT_TAGS: TagItem[] = [
  { id: 'tag-lab', slug: 'hands-on-lab', name: 'Hands-On Lab', color: '#22D3EE' },
  { id: 'tag-beg', slug: 'beginner-friendly', name: 'Beginner Friendly', color: '#10B981' },
  { id: 'tag-track', slug: 'career-track', name: 'Career Track', color: '#FF7E5F' },
  { id: 'tag-ctf', slug: 'ctf-challenge', name: 'CTF Challenge', color: '#F59E0B' },
  { id: 'tag-ai', slug: 'ai-workflow', name: 'AI Workflow', color: '#A78BFA' },
  { id: 'tag-sql', slug: 'sql-postgres', name: 'PostgreSQL', color: '#38BDF8' },
];

export async function fetchCategories(): Promise<CategoryItem[]> {
  try {
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .order('sort_order', { ascending: true });
    if (!error && data && data.length > 0) {
      return data as CategoryItem[];
    }
  } catch {
    // Fallback on legacy DB
  }
  return DEFAULT_CATEGORIES;
}

export async function fetchTags(): Promise<TagItem[]> {
  try {
    const { data, error } = await supabase.from('tags').select('*').order('name');
    if (!error && data && data.length > 0) {
      return data as TagItem[];
    }
  } catch {
    // Fallback on legacy DB
  }
  return DEFAULT_TAGS;
}
