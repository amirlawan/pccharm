import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const SITE_URL = 'https://pccharm.site';
const DEFAULT_TITLE = 'PcCharm™ — Precision Tech Learning & Engineering Studio';
const DEFAULT_DESC =
  'Master Full-Stack Engineering, Cybersecurity, AI, and Cloud through structured tracks, live browser sandboxes, and verifiable skills.';

export interface PageMetaOptions {
  title: string;
  description?: string;
  path?: string;
  noIndex?: boolean;
}

function setMetaTag(selector: string, attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function usePageMeta({ title, description = DEFAULT_DESC, path, noIndex = false }: PageMetaOptions) {
  useEffect(() => {
    const resolvedPath = path ?? window.location.pathname;
    const canonicalUrl = `${SITE_URL}${resolvedPath === '/' ? '/' : resolvedPath}`;

    document.title = title;
    setMetaTag('meta[name="description"]', 'name', 'description', description);
    setMetaTag('meta[property="og:title"]', 'property', 'og:title', title);
    setMetaTag('meta[property="og:description"]', 'property', 'og:description', description);
    setMetaTag('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', description);
    setMetaTag(
      'meta[name="robots"]',
      'name',
      'robots',
      noIndex ? 'noindex, nofollow' : 'index, follow'
    );
    setCanonical(canonicalUrl);
  }, [title, description, path, noIndex]);
}

const ROUTE_META: Record<string, PageMetaOptions> = {
  '/': {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESC,
  },
  '/academy': {
    title: 'Academy & Career Tracks | PcCharm™',
    description:
      'Explore structured engineering, cybersecurity, AI, and cloud tracks with interactive browser sandboxes and verifiable certificates.',
  },
  '/ecosystem': {
    title: 'Ecosystem | PcCharm™',
    description:
      'Discover the PcCharm™ engineering ecosystem: Academy, AI Forge, SecLab, Connect, and Pro Services.',
  },
  '/aiforge': {
    title: 'AI Forge — Applied AI Engineering Labs | PcCharm™',
    description:
      'Build, test, and ship applied AI workflows and agentic systems inside PcCharm™ AI Forge.',
  },
  '/seclab': {
    title: 'SecLab — Hands-On Cybersecurity Ranges | PcCharm™',
    description:
      'Practice defensive and offensive security skills in browser-based capture-the-flag and lab environments.',
  },
  '/connect': {
    title: 'PcCharm™ Connect — Engineering Community & Mentorship',
    description:
      'Connect with fellow learners, mentors, and engineers across specialized tech tracks.',
  },
  '/proservices': {
    title: 'Pro Services & Team Training | PcCharm™',
    description:
      'Custom technical upskilling, security readiness, and engineering studio services for teams.',
  },
  '/blog': {
    title: 'Engineering Blog & Notes | PcCharm™',
    description:
      'Technical articles, release notes, and engineering guides from the PcCharm™ studio.',
  },
  '/community': {
    title: 'Community Channels & Discussions | PcCharm™',
    description:
      'Join track-focused Q&A, share solutions, and collaborate with the PcCharm™ learner community.',
  },
  '/privacy': {
    title: 'Privacy Policy | PcCharm™',
    description:
      'Learn how PcCharm™ collects, processes, protects, and retains your account and learning data.',
  },
  '/terms': {
    title: 'Terms of Service | PcCharm™',
    description:
      'Terms governing your access to PcCharm™ Academy, sandboxes, certificates, and community.',
  },
  '/verify': {
    title: 'Verify Certificate | PcCharm™',
    description:
      'Independently verify the authenticity of a PcCharm™ Academy completion certificate.',
  },
  '/login': {
    title: 'Sign In | PcCharm™',
    description: 'Sign in to your PcCharm™ learning studio.',
    noIndex: true,
  },
  '/signup': {
    title: 'Create Account | PcCharm™',
    description: 'Join PcCharm™ Studio and start learning with live browser sandboxes.',
    noIndex: true,
  },
  '/dashboard': {
    title: 'Learner Dashboard | PcCharm™',
    noIndex: true,
  },
  '/certificates': {
    title: 'My Certificates | PcCharm™',
    noIndex: true,
  },
  '/admin': {
    title: 'Admin Studio | PcCharm™',
    noIndex: true,
  },
};

export function RouteMeta() {
  const { pathname } = useLocation();

  let meta: PageMetaOptions | undefined = ROUTE_META[pathname];

  if (!meta) {
    if (pathname.startsWith('/verify/')) {
      meta = {
        title: 'Certificate Verification | PcCharm™',
        description: 'Verify an authentic PcCharm™ Academy credential.',
      };
    } else if (pathname.startsWith('/u/')) {
      const username = pathname.slice(3).split('/')[0];
      meta = {
        title: `${username ? `@${username}` : 'Learner'} Skills Passport | PcCharm™`,
        description: 'Public engineering skills passport, completed tracks, and verified credentials on PcCharm™.',
      };
    } else if (pathname.startsWith('/blog/')) {
      meta = {
        title: 'Engineering Note | PcCharm™',
        description: 'Technical article and engineering dispatch from PcCharm™.',
      };
    } else if (pathname.startsWith('/learn/')) {
      meta = {
        title: 'Learning Studio | PcCharm™',
        noIndex: true,
      };
    } else {
      meta = {
        title: '404 — Page Not Found | PcCharm™',
        description: 'The requested page could not be found on PcCharm™.',
        noIndex: true,
      };
    }
  }

  usePageMeta({ ...meta, path: pathname });
  return null;
}
