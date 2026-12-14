import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');
const templatePath = path.join(distDir, 'index.html');

if (!fs.existsSync(templatePath)) {
  console.error('prerender-meta: dist/index.html not found. Run vite build first.');
  process.exit(1);
}

const template = fs.readFileSync(templatePath, 'utf8');
const SITE_URL = 'https://pccharm.site';

const ROUTES = [
  {
    route: '/',
    file: 'index.html',
    title: 'PcCharm™ — Precision Tech Learning & Engineering Studio',
    description:
      'Master Full-Stack Engineering, Cybersecurity, AI, and Cloud through structured tracks, live browser sandboxes, and verifiable skills.',
    h1: 'Igniting Minds. Precision Tech Learning & Engineering Studio.',
    summary:
      'Master Full-Stack Engineering, Cybersecurity, Applied AI, and Cloud through structured career tracks, interactive browser sandboxes (JavaScript, Python, SQL, and SecLab), and verifiable skill certificates.',
  },
  {
    route: '/academy',
    file: 'academy.html',
    title: 'Academy & Career Tracks | PcCharm™',
    description:
      'Explore structured engineering, cybersecurity, AI, and cloud tracks with interactive browser sandboxes and verifiable certificates.',
    h1: 'PcCharm™ Academy & Career Tracks',
    summary:
      'Browse structured engineering, cybersecurity, databases, and applied AI courses with live browser labs, quizzes, XP progression, and QR-verifiable completion certificates.',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'PcCharm Academy Career Tracks & Courses',
      url: `${SITE_URL}/academy`,
      itemListElement: [
        {
          '@type': 'Course',
          position: 1,
          name: 'Full-Stack Web Engineering',
          description: 'Interactive TypeScript, React, APIs, and SQL labs in the browser.',
          provider: { '@type': 'Organization', name: 'PcCharm', sameAs: SITE_URL },
        },
        {
          '@type': 'Course',
          position: 2,
          name: 'Cybersecurity & SecLab Ranges',
          description: 'Hands-on defensive and offensive security drills and CTF labs.',
          provider: { '@type': 'Organization', name: 'PcCharm', sameAs: SITE_URL },
        },
        {
          '@type': 'Course',
          position: 3,
          name: 'Applied AI & Databases with AI',
          description: 'Build reliable AI pipelines, evaluations, and SQL-backed systems.',
          provider: { '@type': 'Organization', name: 'PcCharm', sameAs: SITE_URL },
        },
      ],
    },
  },
  {
    route: '/ecosystem',
    file: 'ecosystem.html',
    title: 'Ecosystem | PcCharm™',
    description:
      'Discover the PcCharm™ engineering ecosystem: Academy, AI Forge, SecLab, Connect, and Pro Services.',
    h1: 'The PcCharm™ Engineering Ecosystem',
    summary:
      'Explore how PcCharm Academy, AI Forge, SecLab, Connect, and Pro Services work together to take learners from fundamentals to production readiness.',
  },
  {
    route: '/aiforge',
    file: 'aiforge.html',
    title: 'AI Forge — Applied AI Engineering Labs | PcCharm™',
    description:
      'Build, test, and ship applied AI workflows and agentic systems inside PcCharm™ AI Forge.',
    h1: 'AI Forge — Applied AI Engineering Labs',
    summary:
      'Structured AI engineering workflows, evaluation pipelines, and prompt/agent labs designed for practical production reliability.',
  },
  {
    route: '/seclab',
    file: 'seclab.html',
    title: 'SecLab — Hands-On Cybersecurity Ranges | PcCharm™',
    description:
      'Practice defensive and offensive security skills in browser-based capture-the-flag and lab environments.',
    h1: 'SecLab — Hands-On Cybersecurity Ranges',
    summary:
      'Ethical cybersecurity training ranges, terminal challenges, and defensive hardening exercises directly in your browser.',
  },
  {
    route: '/connect',
    file: 'connect.html',
    title: 'PcCharm™ Connect — Engineering Community & Mentorship',
    description:
      'Connect with fellow learners, mentors, and engineers across specialized tech tracks.',
    h1: 'PcCharm™ Connect — Mentorship & Peer Network',
    summary:
      'Collaborate with engineers, mentors, and cohort peers across specialized technical tracks.',
  },
  {
    route: '/proservices',
    file: 'proservices.html',
    title: 'Pro Services & Team Training | PcCharm™',
    description:
      'Custom technical upskilling, security readiness, and engineering studio services for teams.',
    h1: 'PcCharm™ Pro Services & Team Upskilling',
    summary:
      'Custom technical training programs, security readiness assessments, and engineering studio engagements for organizations.',
  },
  {
    route: '/blog',
    file: 'blog.html',
    title: 'Engineering Blog & Notes | PcCharm™',
    description:
      'Technical articles, release notes, and engineering guides from the PcCharm™ studio.',
    h1: 'PcCharm™ Engineering Blog & Release Notes',
    summary:
      'Read engineering deep dives, platform updates, and practical study guides from the PcCharm studio.',
  },
  {
    route: '/community',
    file: 'community.html',
    title: 'Community Channels & Discussions | PcCharm™',
    description:
      'Join track-focused Q&A, share solutions, and collaborate with the PcCharm™ learner community.',
    h1: 'PcCharm™ Community Channels & Discussions',
    summary:
      'Ask questions, share project walkthroughs, and earn accepted-answer recognition in track-based engineering channels.',
  },
  {
    route: '/verify',
    file: 'verify.html',
    title: 'Verify Certificate | PcCharm™',
    description:
      'Independently verify the authenticity of a PcCharm™ Academy completion certificate.',
    h1: 'Verify a PcCharm™ Certificate',
    summary:
      'Enter a certificate verification code or scan a credential QR code to confirm authenticity and completion details.',
  },
  {
    route: '/privacy',
    file: 'privacy.html',
    title: 'Privacy Policy | PcCharm™',
    description:
      'Learn how PcCharm™ collects, processes, protects, and retains your account and learning data.',
    h1: 'Privacy Policy',
    summary:
      'PcCharm™ collects only account, learning telemetry, community, and essential storage data needed to operate the platform. We do not sell personal data. Contact partners@pccharm.site for GDPR/CCPA access, export, or deletion requests.',
  },
  {
    route: '/terms',
    file: 'terms.html',
    title: 'Terms of Service | PcCharm™',
    description:
      'Terms governing your access to PcCharm™ Academy, sandboxes, certificates, and community.',
    h1: 'Terms of Service',
    summary:
      'Terms of Service for PcCharm™ Studio covering ethical security conduct, acceptable use, intellectual property, certificates, disclaimers, and account termination.',
  },
  {
    route: '/login',
    file: 'login.html',
    title: 'Sign In | PcCharm™',
    description: 'Sign in to your PcCharm™ learning studio.',
    h1: 'Sign In to PcCharm™',
    summary: 'Access your enrolled courses, browser sandboxes, and certificates.',
    noIndex: true,
  },
  {
    route: '/signup',
    file: 'signup.html',
    title: 'Create Account | PcCharm™',
    description: 'Join PcCharm™ Studio and start learning with live browser sandboxes.',
    h1: 'Create Your PcCharm™ Account',
    summary: 'Register for PcCharm™ Academy to track progress, complete labs, and earn verifiable certificates.',
    noIndex: true,
  },
  {
    route: '/dashboard',
    file: 'dashboard.html',
    title: 'Learner Dashboard | PcCharm™',
    description: 'Your PcCharm™ learning progress, streaks, and enrolled tracks.',
    h1: 'Learner Dashboard',
    summary: 'View enrolled courses, streaks, XP, and recommended next lessons.',
    noIndex: true,
  },
  {
    route: '/certificates',
    file: 'certificates.html',
    title: 'My Certificates | PcCharm™',
    description: 'View and share your earned PcCharm™ Academy certificates.',
    h1: 'My Certificates',
    summary: 'Access your verified completion credentials and public passport links.',
    noIndex: true,
  },
  {
    route: '/admin',
    file: 'admin.html',
    title: 'Admin Studio | PcCharm™',
    description: 'PcCharm™ Studio administration console.',
    h1: 'PcCharm™ Admin Studio',
    summary: 'Role-protected administration console.',
    noIndex: true,
  },
];

function loadEnvFile() {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

async function fetchPublishedPosts() {
  loadEnvFile();
  const url = process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return [];

  try {
    const endpoint = `${url.replace(/\/$/, '')}/rest/v1/posts?select=slug,title,excerpt,category,author_name,published_at,created_at&status=eq.published&order=published_at.desc`;
    const res = await fetch(endpoint, {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data.filter((p) => p && typeof p.slug === 'string' && p.slug) : [];
  } catch {
    return [];
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const PUBLIC_NAV_LINKS = [
  { href: '/', label: 'Overview', changefreq: 'weekly', priority: '1.0' },
  { href: '/academy', label: 'Academy', changefreq: 'weekly', priority: '0.9' },
  { href: '/blog', label: 'Engineering Notes', changefreq: 'weekly', priority: '0.8' },
  { href: '/ecosystem', label: 'Ecosystem', changefreq: 'monthly', priority: '0.7' },
  { href: '/community', label: 'Community', changefreq: 'weekly', priority: '0.7' },
  { href: '/aiforge', label: 'AI Forge', changefreq: 'monthly', priority: '0.7' },
  { href: '/seclab', label: 'SecLab', changefreq: 'monthly', priority: '0.7' },
  { href: '/connect', label: 'Connect', changefreq: 'monthly', priority: '0.6' },
  { href: '/proservices', label: 'Pro Services', changefreq: 'monthly', priority: '0.6' },
  { href: '/verify', label: 'Verify Certificate', changefreq: 'monthly', priority: '0.5' },
  { href: '/privacy', label: 'Privacy Policy', changefreq: 'yearly', priority: '0.3' },
  { href: '/terms', label: 'Terms of Service', changefreq: 'yearly', priority: '0.3' },
];

const publishedPosts = await fetchPublishedPosts();
const navLinksHtml = PUBLIC_NAV_LINKS.map(
  (l) => `<a href="${l.href}" style="color:#94a3b8;margin-right:1rem">${escapeHtml(l.label)}</a>`
).join('');

for (const item of ROUTES) {
  const canonical = `${SITE_URL}${item.route === '/' ? '/' : item.route}`;
  const titleEsc = escapeHtml(item.title);
  const descEsc = escapeHtml(item.description);
  const robotsContent = item.noIndex ? 'noindex, nofollow' : 'index, follow';

  let html = template;

  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${titleEsc}</title>`);
  html = html.replace(
    /<link rel="canonical" href="[^"]*"\s*\/?>/,
    `<link rel="canonical" href="${canonical}" />`
  );
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/s,
    `<meta name="description" content="${descEsc}" />`
  );
  html = html.replace(
    /<meta property="og:title" content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${titleEsc}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/s,
    `<meta property="og:description" content="${descEsc}" />`
  );
  html = html.replace(
    /<meta property="og:url" content="[^"]*"\s*\/?>/,
    `<meta property="og:url" content="${canonical}" />`
  );
  html = html.replace(
    /<meta name="twitter:title" content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${titleEsc}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/s,
    `<meta name="twitter:description" content="${descEsc}" />`
  );

  // Inject robots tag + optional route JSON-LD right before </head>
  const extraHead = [`    <meta name="robots" content="${robotsContent}" />`];
  if (item.jsonLd) {
    extraHead.push(
      `    <script type="application/ld+json">${JSON.stringify(item.jsonLd)}</script>`
    );
  }
  if (item.route !== '/') {
    const breadcrumb = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: item.h1, item: canonical },
      ],
    };
    extraHead.push(
      `    <script type="application/ld+json">${JSON.stringify(breadcrumb)}</script>`
    );
  }
  html = html.replace('</head>', `${extraHead.join('\n')}\n  </head>`);

  // Provide semantic crawler-readable content & internal links inside #root (replaced cleanly by React on mount)
  const postLinksHtml =
    item.route === '/blog' && publishedPosts.length > 0
      ? `<section aria-label="Published articles"><ul>${publishedPosts
          .map(
            (p) =>
              `<li><a href="/blog/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a></li>`
          )
          .join('')}</ul></section>`
      : '';

  const fallbackBody = `<div id="root"><main style="max-width:56rem;margin:0 auto;padding:3rem 1.5rem;font-family:system-ui,sans-serif;color:#f1f5f9"><h1>${escapeHtml(
    item.h1
  )}</h1><p>${escapeHtml(item.summary)}</p>${postLinksHtml}<nav aria-label="Site directory" style="margin-top:2rem;font-size:0.875rem">${navLinksHtml}</nav></main></div>`;
  html = html.replace('<div id="root"></div>', fallbackBody);

  const outPath = path.join(distDir, item.file);
  fs.writeFileSync(outPath, html, 'utf8');
}

// Generate dynamic dist/sitemap.xml including any published blog posts
const today = new Date().toISOString().slice(0, 10);
const sitemapEntries = [
  ...PUBLIC_NAV_LINKS.map((l) => ({
    loc: `${SITE_URL}${l.href}`,
    lastmod: today,
    changefreq: l.changefreq,
    priority: l.priority,
  })),
  ...publishedPosts.map((p) => ({
    loc: `${SITE_URL}/blog/${p.slug}`,
    lastmod: (p.published_at || p.created_at || today).slice(0, 10),
    changefreq: 'monthly',
    priority: '0.7',
  })),
];

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapEntries
  .map(
    (u) =>
      `  <url>\n    <loc>${escapeHtml(u.loc)}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
  )
  .join('\n')}\n</urlset>\n`;

fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf8');
console.log(
  `prerender-meta: generated ${ROUTES.length} route HTML files and sitemap.xml (${sitemapEntries.length} URLs) in dist/`
);
