import React, { useEffect, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import { common, createLowlight } from 'lowlight';
import {
  Bold,
  Italic,
  Strikethrough,
  Code,
  FileCode2,
  Heading1,
  Heading2,
  List,
  ListOrdered,
  Quote,
  Link2,
  ImagePlus,
  Undo2,
  Redo2,
  Minus,
} from 'lucide-react';

const lowlight = createLowlight(common);

const CODE_LANGUAGES = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'python', label: 'Python' },
  { value: 'html', label: 'HTML / XML' },
  { value: 'css', label: 'CSS' },
  { value: 'sql', label: 'SQL' },
  { value: 'bash', label: 'Bash / Shell' },
  { value: 'json', label: 'JSON' },
];

interface RichContentEditorProps {
  value: string;
  onChange: (html: string, json?: Record<string, unknown>) => void;
  placeholder?: string;
}

export const RichContentEditor: React.FC<RichContentEditorProps> = ({
  value,
  onChange,
  placeholder = 'Write visually using the toolbar — use "Code Block" for multi-line code snippets...',
}) => {
  const [sourceMode, setSourceMode] = useState(false);
  const [linkInputOpen, setLinkInputOpen] = useState(false);
  const [imageInputOpen, setImageInputOpen] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');
  const [codeLang, setCodeLang] = useState('javascript');

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        codeBlock: false,
      }),
      CodeBlockLowlight.configure({
        lowlight,
        defaultLanguage: 'javascript',
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { class: 'text-cyan-400 underline' },
      }),
      Image.configure({
        HTMLAttributes: { class: 'rounded-xl border border-slate-700 max-w-full my-4' },
      }),
      Placeholder.configure({ placeholder }),
    ],
    content: value || '',
    editorProps: {
      attributes: {
        class:
          'studio-prose min-h-[260px] max-h-[420px] overflow-y-auto px-4 py-3 text-sm text-slate-200 outline-none focus:outline-none',
      },
    },
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML(), ed.getJSON() as Record<string, unknown>);
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (value !== editor.getHTML()) {
      editor.commands.setContent(value || '', { emitUpdate: false });
    }
  }, [value, editor]);

  if (!editor) return null;

  const btnCls = (active: boolean) =>
    `rounded-lg p-1.5 transition ${
      active
        ? 'bg-cyan-500/20 text-cyan-300'
        : 'text-slate-400 hover:bg-slate-800 hover:text-white'
    }`;

  const insertOrToggleCodeBlock = () => {
    if (editor.isActive('codeBlock')) {
      editor.chain().focus().toggleCodeBlock().run();
      return;
    }
    // Strip accidental inline <code> marks inside selection before wrapping in unified <pre><code> block
    editor.chain().focus().unsetCode().setCodeBlock({ language: codeLang }).run();
  };

  const applyLink = () => {
    if (urlDraft.trim()) {
      editor.chain().focus().setLink({ href: urlDraft.trim() }).run();
    } else {
      editor.chain().focus().unsetLink().run();
    }
    setUrlDraft('');
    setLinkInputOpen(false);
  };

  const applyImage = () => {
    if (urlDraft.trim()) {
      editor.chain().focus().setImage({ src: urlDraft.trim() }).run();
    }
    setUrlDraft('');
    setImageInputOpen(false);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-700 bg-[#070A12]">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0B1020] px-2.5 py-2">
        <div className="flex flex-wrap items-center gap-0.5">
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            className={btnCls(editor.isActive('heading', { level: 1 }))}
            title="Heading 1"
          >
            <Heading1 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            className={btnCls(editor.isActive('heading', { level: 2 }))}
            title="Heading 2"
          >
            <Heading2 className="h-4 w-4" />
          </button>
          <span className="mx-1 h-4 w-px bg-slate-800" />
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBold().run()}
            className={btnCls(editor.isActive('bold'))}
            title="Bold"
          >
            <Bold className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleItalic().run()}
            className={btnCls(editor.isActive('italic'))}
            title="Italic"
          >
            <Italic className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleStrike().run()}
            className={btnCls(editor.isActive('strike'))}
            title="Strikethrough"
          >
            <Strikethrough className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleCode().run()}
            className={btnCls(editor.isActive('code'))}
            title="Inline Code (single word/phrase)"
          >
            <Code className="h-4 w-4" />
          </button>
          <span className="mx-1 h-4 w-px bg-slate-800" />
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={btnCls(editor.isActive('bulletList'))}
            title="Bullet List"
          >
            <List className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            className={btnCls(editor.isActive('orderedList'))}
            title="Numbered List"
          >
            <ListOrdered className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            className={btnCls(editor.isActive('blockquote'))}
            title="Callout / Blockquote"
          >
            <Quote className="h-4 w-4" />
          </button>

          {/* Unified Multi-Line Code Block Control */}
          <div className="mx-1 flex items-center gap-1 rounded-lg border border-slate-700/80 bg-[#070A12] px-1.5 py-0.5">
            <button
              type="button"
              onClick={insertOrToggleCodeBlock}
              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                editor.isActive('codeBlock')
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-slate-300 hover:text-white'
              }`}
              title="Multi-line Code Block"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              Code Block
            </button>
            <select
              aria-label="Code block language"
              value={
                editor.isActive('codeBlock')
                  ? editor.getAttributes('codeBlock').language || codeLang
                  : codeLang
              }
              onChange={(e) => {
                const lang = e.target.value;
                setCodeLang(lang);
                if (editor.isActive('codeBlock')) {
                  editor.chain().focus().updateAttributes('codeBlock', { language: lang }).run();
                }
              }}
              className="bg-transparent font-mono text-[10px] text-cyan-300 outline-none"
            >
              {CODE_LANGUAGES.map((l) => (
                <option key={l.value} value={l.value} className="bg-[#0B1020]">
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
            className={btnCls(false)}
            title="Divider"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="mx-1 h-4 w-px bg-slate-800" />
          <button
            type="button"
            onClick={() => {
              setImageInputOpen(false);
              setUrlDraft(editor.getAttributes('link').href || '');
              setLinkInputOpen((v) => !v);
            }}
            className={btnCls(editor.isActive('link'))}
            title="Insert Link"
          >
            <Link2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setLinkInputOpen(false);
              setUrlDraft('');
              setImageInputOpen((v) => !v);
            }}
            className={btnCls(false)}
            title="Insert Image URL"
          >
            <ImagePlus className="h-4 w-4" />
          </button>
          <span className="mx-1 h-4 w-px bg-slate-800" />
          <button
            type="button"
            onClick={() => editor.chain().focus().undo().run()}
            className={btnCls(false)}
            title="Undo"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => editor.chain().focus().redo().run()}
            className={btnCls(false)}
            title="Redo"
          >
            <Redo2 className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setSourceMode((s) => !s)}
          className="rounded-lg border border-slate-700 px-2.5 py-1 font-mono text-[10px] text-slate-300 hover:text-white"
        >
          {sourceMode ? 'Visual Editor' : 'HTML Source'}
        </button>
      </div>

      {(linkInputOpen || imageInputOpen) && (
        <div className="flex items-center gap-2 border-b border-slate-800 bg-[#0E1422] px-3 py-2 text-xs">
          <input
            type="url"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder={imageInputOpen ? 'https://example.com/diagram.png' : 'https://example.com'}
            className="flex-1 rounded-lg border border-slate-700 bg-[#070A12] px-2.5 py-1 text-white outline-none focus:border-cyan-400"
          />
          <button
            type="button"
            onClick={imageInputOpen ? applyImage : applyLink}
            className="rounded-lg bg-[#FF7E5F] px-3 py-1 font-semibold text-[#070A12]"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={() => {
              setLinkInputOpen(false);
              setImageInputOpen(false);
            }}
            className="rounded-lg border border-slate-700 px-2.5 py-1 text-slate-300"
          >
            Cancel
          </button>
        </div>
      )}

      {sourceMode ? (
        <textarea
          rows={12}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full bg-[#060911] p-3 font-mono text-xs text-cyan-200 outline-none"
        />
      ) : (
        <EditorContent editor={editor} />
      )}
    </div>
  );
};
