import React from 'react';
import {
  Code2,
  Database,
  Terminal,
  ShieldAlert,
  ShieldCheck,
  Network,
  Bot,
  Brain,
  LineChart,
  Cloud,
  GitBranch,
  FileCode2,
  Compass,
  PenTool,
  RefreshCw,
  Globe,
  Cpu,
  Layers,
  BookOpen,
  Sparkles,
} from 'lucide-react';

interface CourseIconProps {
  icon?: string | null;
  category?: string | null;
  className?: string;
}

/**
 * Maps legacy FontAwesome class strings stored in Supabase `courses.icon`
 * to crisp, consistent Lucide SVG icons without shipping FontAwesome CDN.
 */
export const CourseIcon: React.FC<CourseIconProps> = ({
  icon,
  category,
  className = 'h-5 w-5',
}) => {
  const key = (icon || '').toLowerCase();
  const cat = (category || '').toLowerCase();

  if (key.includes('html') || key.includes('css') || key.includes('js') || key.includes('bootstrap')) {
    return <Code2 className={className} />;
  }
  if (key.includes('react')) return <Layers className={className} />;
  if (key.includes('python') || key.includes('php') || key.includes('java') || key.includes('hashtag')) {
    return <Cpu className={className} />;
  }
  if (key.includes('file-code')) return <FileCode2 className={className} />;
  if (key.includes('database')) return <Database className={className} />;
  if (key.includes('linux')) return <Terminal className={className} />;
  if (key.includes('network-wired')) return <Network className={className} />;
  if (key.includes('user-secret') || key.includes('mask')) return <ShieldAlert className={className} />;
  if (key.includes('shield')) return <ShieldCheck className={className} />;
  if (key.includes('robot')) return <Bot className={className} />;
  if (key.includes('comments') || key.includes('brain')) return <Brain className={className} />;
  if (key.includes('chart')) return <LineChart className={className} />;
  if (key.includes('cloud')) return <Cloud className={className} />;
  if (key.includes('git')) return <GitBranch className={className} />;
  if (key.includes('map-signs')) return <Compass className={className} />;
  if (key.includes('pencil')) return <PenTool className={className} />;
  if (key.includes('sync')) return <RefreshCw className={className} />;
  if (key.includes('globe')) return <Globe className={className} />;
  if (key.includes('hourglass')) return <Sparkles className={className} />;

  if (cat.includes('cyber')) return <ShieldCheck className={className} />;
  if (cat.includes('data')) return <Database className={className} />;
  if (cat.includes('ai')) return <Brain className={className} />;
  if (cat.includes('cloud')) return <Cloud className={className} />;

  return <BookOpen className={className} />;
};
