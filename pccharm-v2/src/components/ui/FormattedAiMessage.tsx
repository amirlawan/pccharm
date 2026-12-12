import React, { useMemo } from 'react';
import { marked } from 'marked';
import { sanitizeLessonHtml } from '../../lib/sanitize';

interface FormattedAiMessageProps {
  content: string;
  className?: string;
}

marked.setOptions({
  breaks: true,
  gfm: true,
});

export const FormattedAiMessage: React.FC<FormattedAiMessageProps> = ({ content, className = '' }) => {
  const safeHtml = useMemo(() => {
    const rawHtml = marked.parse(content || '', { async: false }) as string;
    return sanitizeLessonHtml(rawHtml);
  }, [content]);

  return (
    <div
      className={`ai-prose space-y-2 text-xs leading-relaxed text-slate-200 [&_h1]:text-sm [&_h1]:font-bold [&_h1]:text-white [&_h2]:mt-2 [&_h2]:text-xs [&_h2]:font-bold [&_h2]:text-cyan-300 [&_h3]:mt-2 [&_h3]:text-xs [&_h3]:font-bold [&_h3]:text-cyan-300 [&_ul]:list-disc [&_ul]:pl-4 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:pl-4 [&_ol]:space-y-1 [&_code]:rounded [&_code]:bg-slate-800/90 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[11px] [&_code]:text-amber-300 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:border [&_pre]:border-slate-700 [&_pre]:bg-[#070A12] [&_pre]:p-2.5 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-slate-200 [&_strong]:font-semibold [&_strong]:text-white [&_a]:text-cyan-300 [&_a]:underline ${className}`}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
};
