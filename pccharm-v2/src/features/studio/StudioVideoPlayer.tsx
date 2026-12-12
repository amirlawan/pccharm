import React, { useRef, useState } from 'react';
import { Play, ShieldCheck } from 'lucide-react';

interface StudioVideoPlayerProps {
  videoUrl: string;
  videoSourceType?: 'external' | 'upload' | null;
  title: string;
}

function extractYouTubeId(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.hostname.includes('youtu.be')) {
      return url.pathname.replace('/', '').trim() || null;
    }
    if (url.hostname.includes('youtube.com') || url.hostname.includes('youtube-nocookie.com')) {
      if (url.pathname.startsWith('/embed/')) {
        return url.pathname.split('/embed/')[1]?.split('/')[0] || null;
      }
      return url.searchParams.get('v');
    }
  } catch {
    // Not a valid URL
  }
  return null;
}

function extractVimeoId(raw: string): string | null {
  const match = raw.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  return match ? match[1] : null;
}

function isDirectVideo(raw: string, sourceType?: 'external' | 'upload' | null): boolean {
  if (sourceType === 'upload') return true;
  return /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(raw);
}

/**
 * Built-in Studio Video Player:
 * - Direct/uploaded MP4/WebM renders with a native dark studio player + speed selector.
 * - External YouTube/Vimeo links render behind a PcCharm poster mask using privacy-enhanced
 *   youtube-nocookie embeds with minimal branding so learners stay inside the studio frame.
 */
export const StudioVideoPlayer: React.FC<StudioVideoPlayerProps> = ({
  videoUrl,
  videoSourceType,
  title,
}) => {
  const [activated, setActivated] = useState(false);
  const [speed, setSpeed] = useState(1);
  const videoRef = useRef<HTMLVideoElement>(null);

  const ytId = extractYouTubeId(videoUrl);
  const vimeoId = extractVimeoId(videoUrl);
  const direct = isDirectVideo(videoUrl, videoSourceType);

  const handleSpeedChange = (nextSpeed: number) => {
    setSpeed(nextSpeed);
    if (videoRef.current) {
      videoRef.current.playbackRate = nextSpeed;
    }
  };

  if (direct) {
    return (
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#050811]">
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#0B1020] px-4 py-2 text-xs">
          <span className="flex items-center gap-1.5 font-mono text-cyan-300">
            <ShieldCheck className="h-3.5 w-3.5" /> PCCHARM STUDIO PLAYER
          </span>
          <div className="flex items-center gap-1">
            {[0.75, 1, 1.25, 1.5, 2].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => handleSpeedChange(r)}
                className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                  speed === r ? 'bg-[#FF7E5F] text-[#070A12] font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                {r}x
              </button>
            ))}
          </div>
        </div>
        <video
          ref={videoRef}
          src={videoUrl}
          controls
          controlsList="nodownload"
          className="aspect-video w-full bg-black"
        />
      </div>
    );
  }

  const embedSrc = ytId
    ? `https://www.youtube-nocookie.com/embed/${ytId}?rel=0&modestbranding=1&iv_load_policy=3&autoplay=1`
    : vimeoId
    ? `https://player.vimeo.com/video/${vimeoId}?title=0&byline=0&portrait=0&autoplay=1`
    : videoUrl;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#050811]">
      <div className="flex items-center justify-between border-b border-slate-800 bg-[#0B1020] px-4 py-2 text-xs">
        <span className="flex items-center gap-1.5 font-mono text-cyan-300">
          <ShieldCheck className="h-3.5 w-3.5" /> PCCHARM STUDIO PLAYER
        </span>
        <span className="font-mono text-[10px] text-slate-500">EMBED PROTECTED</span>
      </div>

      {!activated ? (
        <button
          type="button"
          onClick={() => setActivated(true)}
          className="group relative flex aspect-video w-full flex-col items-center justify-center gap-3 bg-[radial-gradient(circle_at_center,_rgba(34,211,238,0.12),_#050811_70%)] p-6 text-center"
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#FF7E5F] text-[#070A12] shadow-lg shadow-[#FF7E5F]/25 transition group-hover:scale-105">
            <Play className="ml-0.5 h-7 w-7 fill-current" />
          </div>
          <div>
            <div className="font-display text-base font-bold text-white">{title}</div>
            <div className="mt-0.5 font-mono text-xs text-cyan-300">
              Click to start lesson video inside PcCharm Studio
            </div>
          </div>
        </button>
      ) : (
        <iframe
          title={title}
          src={embedSrc}
          className="aspect-video w-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      )}
    </div>
  );
};
