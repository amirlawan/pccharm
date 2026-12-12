import React, { useState } from 'react';
import { Bot, Send, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { FormattedAiMessage } from '../../components/ui/FormattedAiMessage';

interface StudioCoachProps {
  courseId: string;
  lessonId?: string;
  lessonTitle: string;
  lessonContext: string;
}

export const StudioCoach: React.FC<StudioCoachProps> = ({
  courseId,
  lessonId,
  lessonTitle,
  lessonContext,
}) => {
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);

  const ask = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!prompt.trim() || busy) return;
    setBusy(true);
    setAnswer('');
    try {
      const { data, error } = await supabase.functions.invoke('ai-assistant', {
        body: {
          mode: 'coach',
          courseId,
          lessonId,
          message: prompt,
          context: `Lesson: ${lessonTitle}\n${lessonContext}`,
        },
      });
      if (error) throw error;
      setAnswer(data?.answer || 'I could not generate a response.');
    } catch (error) {
      setAnswer(error instanceof Error ? error.message : 'The AI coach is temporarily unavailable.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {open && (
        <aside className="fixed right-4 bottom-20 z-40 w-[min(390px,calc(100vw-2rem))] rounded-2xl border border-slate-700 bg-[#0B1020] p-4 shadow-2xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Bot className="h-4 w-4 text-cyan-300" /> AI Study Coach
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close AI coach">
              <X className="h-4 w-4 text-slate-400" />
            </button>
          </div>
          <div className="mt-3 max-h-64 overflow-y-auto rounded-xl border border-slate-800 bg-[#070A12] p-3 text-xs leading-relaxed text-slate-300">
            {busy ? (
              'Thinking through this lesson...'
            ) : answer ? (
              <FormattedAiMessage content={answer} />
            ) : (
              'Ask for an explanation or a Socratic hint.'
            )}
          </div>
          <form onSubmit={ask} className="mt-3 flex gap-2">
            <input
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="Explain this concept..."
              className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#070A12] px-3 py-2 text-xs text-white"
            />
            <button
              type="submit"
              disabled={busy || !prompt.trim()}
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500 text-slate-950 disabled:opacity-40"
              aria-label="Ask AI coach"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </aside>
      )}
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="fixed right-4 bottom-36 z-40 inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-[#0E1422] px-3 py-2 text-xs font-bold text-cyan-300 shadow-xl"
      >
        <Bot className="h-4 w-4" /> Coach
      </button>
    </>
  );
};
