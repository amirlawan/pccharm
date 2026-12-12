import { supabase } from '../lib/supabase';

export async function getUserEnrollments(userId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('enrollments')
    .select('course_id')
    .eq('user_id', userId);

  if (error || !data) return [];
  return data.map((row: { course_id: string }) => row.course_id);
}

export async function enrollInCourse(courseId: string, userId: string) {
  const { data, error } = await supabase
    .from('enrollments')
    .insert([{ user_id: userId, course_id: courseId }])
    .select();

  if (!error) {
    supabase
      .from('user_activity_logs')
      .insert([{ user_id: userId, activity_type: 'enroll', course_id: courseId, xp_earned: 10 }])
      .then(() => {});
  }

  return { data, error };
}

export async function unenrollFromCourse(courseId: string, userId: string) {
  const { data, error } = await supabase
    .from('enrollments')
    .delete()
    .eq('user_id', userId)
    .eq('course_id', courseId)
    .select();

  if (!error && (!data || data.length === 0)) {
    return {
      data: null,
      error: new Error(
        'Deletion was blocked by database RLS policy. Ensure users can delete their own enrollments.'
      ),
    };
  }
  return { data, error };
}

export async function getCourseProgress(userId: string, courseId: string) {
  const { data, error } = await supabase
    .from('enrollments')
    .select('progress, completed_lessons')
    .eq('user_id', userId)
    .eq('course_id', courseId)
    .single();

  if (error || !data) {
    return { progress: 0, completed_lessons: [] as string[] };
  }
  return {
    progress: (data.progress as number) || 0,
    completed_lessons: (data.completed_lessons as string[]) || [],
  };
}

export async function markLessonComplete(
  userId: string,
  courseId: string,
  lessonId: string
): Promise<{
  success: boolean;
  alreadyComplete?: boolean;
  progress: number;
  completedLessons: string[];
  error?: unknown;
}> {
  try {
    // Prefer V2 server-side RPC (updates progress, XP, and issues certificate at 100%)
    const { data: rpcData, error: rpcError } = await supabase.rpc('complete_lesson_v2', {
      p_course_id: courseId,
      p_lesson_id: lessonId,
    });

    if (!rpcError && rpcData) {
      const payload = rpcData as {
        progress?: number;
        completed_lessons?: string[];
        already_complete?: boolean;
      };

      if (!payload.already_complete) {
        supabase
          .from('user_activity_logs')
          .insert([
            {
              user_id: userId,
              activity_type: 'lesson_complete',
              course_id: courseId,
              lesson_id: lessonId,
              xp_earned: 25,
            },
          ])
          .then(() => {});
      }

      return {
        success: true,
        alreadyComplete: payload.already_complete,
        progress: payload.progress || 0,
        completedLessons: payload.completed_lessons || [lessonId],
      };
    }

    // Fallback for legacy DB
    const { data: enrollment, error: fetchError } = await supabase
      .from('enrollments')
      .select('completed_lessons, progress')
      .eq('user_id', userId)
      .eq('course_id', courseId)
      .single();

    if (fetchError) throw fetchError;

    const existing = (enrollment?.completed_lessons as string[]) || [];
    if (existing.includes(lessonId)) {
      return {
        success: true,
        alreadyComplete: true,
        progress: (enrollment?.progress as number) || 0,
        completedLessons: existing,
      };
    }

    const updatedLessons = [...existing, lessonId];
    const { data: allLessons, error: lessonsError } = await supabase
      .from('lessons')
      .select('id, title')
      .eq('course_id', courseId);

    if (lessonsError) throw lessonsError;

    const playable = (allLessons || []).filter(
      (l: { id: string; title?: string }) => !l.title?.toLowerCase().startsWith('module ')
    );
    const denom = playable.length > 0 ? playable.length : allLessons?.length || 1;
    const completedCount = updatedLessons.filter((id) =>
      (playable.length > 0 ? playable : allLessons || []).some(
        (l: { id: string }) => l.id === id
      )
    ).length;
    const progress = Math.min(100, Math.round((completedCount / denom) * 100));

    const { error: updateError } = await supabase
      .from('enrollments')
      .update({
        completed_lessons: updatedLessons,
        progress,
      })
      .eq('user_id', userId)
      .eq('course_id', courseId);

    if (updateError) throw updateError;

    return {
      success: true,
      progress,
      completedLessons: updatedLessons,
    };
  } catch (error) {
    return {
      success: false,
      progress: 0,
      completedLessons: [],
      error,
    };
  }
}

export async function loadLessonNote(userId: string, lessonId: string): Promise<string> {
  const localKey = `notes_${userId}_${lessonId}`;
  try {
    const { data, error } = await supabase
      .from('lesson_notes')
      .select('content')
      .eq('user_id', userId)
      .eq('lesson_id', lessonId)
      .maybeSingle();

    if (!error && data && typeof data.content === 'string') {
      localStorage.setItem(localKey, data.content);
      return data.content;
    }
  } catch {
    // Fallback cleanly
  }
  return localStorage.getItem(localKey) || '';
}

export async function saveLessonNote(
  userId: string,
  courseId: string,
  lessonId: string,
  content: string
): Promise<'cloud' | 'local'> {
  const localKey = `notes_${userId}_${lessonId}`;
  localStorage.setItem(localKey, content);
  try {
    const { error } = await supabase.from('lesson_notes').upsert(
      {
        user_id: userId,
        course_id: courseId,
        lesson_id: lessonId,
        content,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,lesson_id' }
    );
    if (!error) return 'cloud';
  } catch {
    // Ignore
  }
  return 'local';
}
