import { supabase } from '../lib/supabase';
import type { WaitlistEntry } from '../types/database';

export async function submitLead(email: string, source: string) {
  const cleanEmail = email.trim();
  const { error } = await supabase
    .from('leads')
    .insert([{ email: cleanEmail, source }]);

  if (!error) return { error: null };

  // Graceful fallback if connected to legacy DB with course_waitlist
  const fallback = await supabase
    .from('course_waitlist')
    .insert([{ email: cleanEmail, course_id: source }]);
  return { error: fallback.error };
}

export async function fetchLeads(): Promise<WaitlistEntry[]> {
  const { data, error } = await supabase
    .from('leads')
    .select('*')
    .order('created_at', { ascending: false });

  if (!error && data) {
    return (data as WaitlistEntry[]).map((row) => ({
      ...row,
      course_id: row.source || row.course_id || 'general',
    }));
  }

  const fb = await supabase
    .from('course_waitlist')
    .select('*')
    .order('created_at', { ascending: false });
  return (fb.data as WaitlistEntry[]) || [];
}

export async function deleteLead(id: string) {
  const { error } = await supabase.from('leads').delete().eq('id', id);
  if (!error) return { error: null };
  return supabase.from('course_waitlist').delete().eq('id', id);
}

export async function countLeads(): Promise<number> {
  const { count, error } = await supabase
    .from('leads')
    .select('*', { count: 'exact', head: true });
  if (!error && typeof count === 'number') return count;

  const fb = await supabase
    .from('course_waitlist')
    .select('*', { count: 'exact', head: true });
  return fb.count || 0;
}
