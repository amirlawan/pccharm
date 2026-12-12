import { supabase } from '../lib/supabase';
import type { CareerTrack } from '../types/database';

interface DbTrackRow {
  id: string;
  slug: string;
  title: string;
  tagline: string | null;
  description: string | null;
  role_outcome: string | null;
  accent: string | null;
  estimated_hours: number | null;
  skills: string[] | null;
  is_published: boolean;
  sort_order: number;
}

interface DbTrackCourseRow {
  track_id: string;
  course_id: string;
  sort_order: number;
}

export async function fetchTracks(includeDrafts = false): Promise<CareerTrack[]> {
  let query = supabase
    .from('tracks')
    .select('*')
    .order('sort_order', { ascending: true });

  if (!includeDrafts) {
    query = query.eq('is_published', true);
  }

  const [{ data: tracksData, error: tracksErr }, { data: linksData }] = await Promise.all([
    query,
    supabase.from('track_courses').select('*').order('sort_order', { ascending: true }),
  ]);

  if (tracksErr || !tracksData) return [];

  const linksByTrack = new Map<string, string[]>();
  ((linksData as DbTrackCourseRow[]) || []).forEach((link) => {
    const arr = linksByTrack.get(link.track_id) || [];
    arr.push(link.course_id);
    linksByTrack.set(link.track_id, arr);
  });

  return (tracksData as DbTrackRow[]).map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    tagline: row.tagline || '',
    description: row.description || '',
    roleOutcome: row.role_outcome || 'Engineer',
    accent: row.accent || 'coral',
    estimatedHours: row.estimated_hours || 20,
    courseIds: linksByTrack.get(row.id) || [],
    skills: Array.isArray(row.skills) ? row.skills : [],
    is_published: row.is_published,
    sort_order: row.sort_order,
  }));
}

export async function saveTrack(track: {
  id: string;
  slug: string;
  title: string;
  tagline: string;
  description: string;
  role_outcome: string;
  accent: string;
  estimated_hours: number;
  skills: string[];
  is_published: boolean;
  sort_order: number;
  courseIds: string[];
}) {
  const { courseIds, ...trackRecord } = track;
  const { error } = await supabase.from('tracks').upsert(
    {
      ...trackRecord,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
  if (error) return { error };

  await supabase.from('track_courses').delete().eq('track_id', track.id);
  if (courseIds.length > 0) {
    const linkErr = await supabase.from('track_courses').insert(
      courseIds.map((course_id, idx) => ({
        track_id: track.id,
        course_id,
        sort_order: idx + 1,
      }))
    );
    if (linkErr.error) return { error: linkErr.error };
  }
  return { error: null };
}

export async function deleteTrack(id: string) {
  return supabase.from('tracks').delete().eq('id', id);
}

export async function fetchTrackIdsForCourse(courseId: string): Promise<string[]> {
  const { data } = await supabase
    .from('track_courses')
    .select('track_id')
    .eq('course_id', courseId);
  return ((data as { track_id: string }[]) || []).map((r) => r.track_id);
}

export async function setTracksForCourse(courseId: string, trackIds: string[]) {
  await supabase.from('track_courses').delete().eq('course_id', courseId);
  if (trackIds.length > 0) {
    await supabase.from('track_courses').insert(
      trackIds.map((track_id) => ({
        track_id,
        course_id: courseId,
        sort_order: 99,
      }))
    );
  }
}
