import React, { useState } from 'react';
import { CheckCircle2, XCircle, RotateCcw, ArrowRight } from 'lucide-react';
import type { TransformedQuizQuestion } from '../../types/database';

interface QuizEngineProps {
  title?: string;
  questions: TransformedQuizQuestion[];
  passScore?: number;
  onComplete: (result?: { score: number; passed: boolean }) => void;
}

export const QuizEngine: React.FC<QuizEngineProps> = ({
  title = 'Knowledge Check',
  questions,
  passScore = 70,
  onComplete,
}) => {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  if (questions.length === 0) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#070A12] p-6 text-center text-sm text-slate-400">
        No questions have been published for this quiz yet.
      </div>
    );
  }

  const answeredCount = Object.keys(answers).length;
  const correctCount = questions.reduce(
    (acc, q, idx) => (answers[idx] === q.correct_index ? acc + 1 : acc),
    0
  );
  const percent = Math.round((correctCount / questions.length) * 100);
  const passed = percent >= passScore;

  const handleReset = () => {
    setAnswers({});
    setSubmitted(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
        <div>
          <h3 className="font-display text-lg font-bold text-white">{title}</h3>
          <p className="text-xs text-slate-400">
            {questions.length} question{questions.length > 1 ? 's' : ''} · Passing score: {passScore}%
          </p>
        </div>
        {submitted && (
          <span
            className={`rounded-full px-3 py-1 font-mono text-xs font-semibold ${
              passed
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'bg-red-500/15 text-red-300'
            }`}
          >
            Score: {percent}% ({correctCount}/{questions.length})
          </span>
        )}
      </div>

      <div className="space-y-5">
        {questions.map((q, qIdx) => {
          const picked = answers[qIdx];
          return (
            <div key={q.id || qIdx} className="rounded-xl border border-slate-800 bg-[#070A12] p-4">
              <p className="text-sm font-semibold text-white">
                <span className="mr-2 font-mono text-xs text-cyan-400">Q{qIdx + 1}.</span>
                {q.question}
              </p>

              <div className="mt-3 space-y-2">
                {q.options.map((opt, oIdx) => {
                  const isSelected = picked === oIdx;
                  const isCorrect = q.correct_index === oIdx;

                  let style =
                    'border-slate-800 bg-[#0E1422] text-slate-300 hover:border-slate-700';
                  if (!submitted && isSelected) {
                    style = 'border-[#22D3EE] bg-cyan-500/10 text-white';
                  } else if (submitted && isCorrect) {
                    style = 'border-emerald-500/60 bg-emerald-500/10 text-emerald-200';
                  } else if (submitted && isSelected && !isCorrect) {
                    style = 'border-red-500/60 bg-red-500/10 text-red-200';
                  }

                  return (
                    <button
                      key={oIdx}
                      type="button"
                      disabled={submitted}
                      onClick={() => setAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                      className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${style}`}
                    >
                      <span>{opt}</span>
                      {submitted && isCorrect && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                      )}
                      {submitted && isSelected && !isCorrect && (
                        <XCircle className="h-4 w-4 shrink-0 text-red-400" />
                      )}
                    </button>
                  );
                })}
              </div>

              {submitted && q.explanation && (
                <p className="mt-3 rounded-lg bg-slate-900/90 px-3 py-2 text-xs text-slate-300">
                  <strong className="text-cyan-300">Explanation:</strong> {q.explanation}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        {!submitted ? (
          <button
            type="button"
            disabled={answeredCount < questions.length}
            onClick={() => setSubmitted(true)}
            className="rounded-xl bg-[#FF7E5F] px-5 py-2.5 text-xs font-semibold text-[#070A12] transition hover:brightness-110 disabled:opacity-40"
          >
            Submit Answers ({answeredCount}/{questions.length})
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-slate-600"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Retry
            </button>
            {passed && (
              <button
                type="button"
                onClick={() => onComplete({ score: percent, passed })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2 text-xs font-semibold text-slate-950"
              >
                Mark Module Passed &amp; Continue <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
