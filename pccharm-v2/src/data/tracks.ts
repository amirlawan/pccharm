import { CareerTrack } from '../types/database';

export const CAREER_TRACKS: CareerTrack[] = [
  {
    id: 'track-fullstack',
    slug: 'full-stack-architect',
    title: 'Full-Stack Web Architect',
    tagline: 'From semantic markup & state machines to relational Postgres queries.',
    description:
      'Build production-grade web applications end to end. Pair live browser HTML/CSS/JS sandboxes with React UI architecture, Git workflows, and SQL data modeling.',
    roleOutcome: 'Full-Stack Software Engineer',
    accent: 'coral',
    estimatedHours: 48,
    courseIds: ['html', 'css', 'js', 'react', 'sql', 'git'],
    skills: ['Semantic HTML5', 'Modern CSS', 'TypeScript / ES6+', 'React Architecture', 'PostgreSQL & SQL', 'Git Workflows'],
  },
  {
    id: 'track-security',
    slug: 'security-operator',
    title: 'Cybersecurity & SecLab Operator',
    tagline: 'Master Linux internals, TCP/IP defense, and ethical penetration testing.',
    description:
      'Go beyond theory. Understand how networks fail, inspect logs and packets, and practice offensive & defensive security methodologies aligned with PcCharm SecLab.',
    roleOutcome: 'Junior Security Analyst / Pentester',
    accent: 'cyan',
    estimatedHours: 42,
    courseIds: ['linux', 'networking', 'network-security', 'ethical-hacking', 'pentesting'],
    skills: ['Linux CLI & Permissions', 'TCP/IP & OSI Stack', 'Firewalls & IDS', 'Recon & Enumeration', 'Exploit Analysis'],
  },
  {
    id: 'track-ai',
    slug: 'applied-ai-builder',
    title: 'Applied AI & Data Engineer',
    tagline: 'Python fundamentals, data pipelines, and real LLM workflow engineering.',
    description:
      'Combine Python, SQL analytics, and applied AI engineering to build intelligent systems, data-driven tools, and automated workflows.',
    roleOutcome: 'Applied AI / Data Developer',
    accent: 'emerald',
    estimatedHours: 36,
    courseIds: ['python', 'sql', 'data-science', 'ai-intro', 'chatgpt'],
    skills: ['Python 3.12', 'Data Analysis', 'SQL Aggregations', 'AI Foundations', 'Prompt & LLM Engineering'],
  },
  {
    id: 'track-cloud',
    slug: 'cloud-systems-foundation',
    title: 'Systems, Cloud & Delivery',
    tagline: 'Operate Linux servers, version control, cloud platforms, and agile shipping.',
    description:
      'Essential engineering infrastructure skills for shipping reliable software in modern cloud teams.',
    roleOutcome: 'Cloud / DevOps Associate',
    accent: 'amber',
    estimatedHours: 28,
    courseIds: ['linux', 'git', 'cloud', 'agile', 'technical-writing'],
    skills: ['Shell Automation', 'Git Branching', 'Cloud Primitives', 'Agile Delivery', 'Technical Docs'],
  },
];

export interface BlogArticle {
  slug: string;
  title: string;
  excerpt: string;
  category: 'Cybersecurity' | 'Engineering' | 'AI & Data' | 'Platform';
  date: string;
  readTime: string;
  author: string;
  authorRole: string;
  body: string[];
  codeSample?: {
    filename: string;
    code: string;
  };
}

export const ENGINEERING_ARTICLES: BlogArticle[] = [
  {
    slug: 'learn-prove-ship-pedagogy',
    title: 'Why Passive Video Courses Fail — And Our Learn → Prove → Ship Loop',
    excerpt:
      'Watching 40 hours of tutorials creates an illusion of competence. Here is how PcCharm structures every module around verifiable execution.',
    category: 'Platform',
    date: 'Dec 2026',
    readTime: '5 min read',
    author: 'PcCharm Engineering',
    authorRole: 'Curriculum Architecture',
    body: [
      'Traditional tech education optimizes for completion clicks rather than real engineering fluency. Learners finish a course without ever debugging a failing test, writing a clean SQL join, or defending an architectural decision.',
      'In PcCharm Studio, every module follows a three-stage loop: Learn (concise technical briefs with synced cloud notes), Prove (live browser sandboxes with automated assertions), and Ship (portfolio artifacts and verifiable credentials).',
      'By keeping the verification layer close to the reading surface, learners get immediate feedback without waiting for heavy local environment setup.',
    ],
  },
  {
    slug: 'zero-trust-in-modern-web-labs',
    title: 'Designing Browser-Native Sandboxes for Web, Python, and Security Drills',
    excerpt:
      'How isolated iframes, deterministic validators, and flag challenges let learners test real code safely inside the browser.',
    category: 'Cybersecurity',
    date: 'Nov 2026',
    readTime: '6 min read',
    author: 'PcCharm SecLab Team',
    authorRole: 'Security Engineering',
    body: [
      'Running untrusted learner code directly inside an application origin is a classic XSS vector. Browser sandboxes require strict iframe sandbox attributes and clear separation between evaluation logic and user session tokens.',
      'For Web labs, sandboxed iframe previews paired with deterministic DOM checks validate semantic structure, accessibility landmarks, and CSS layout rules immediately.',
      'For SecLab scenarios, learners inspect simulated logs, decode payloads, and submit verified challenge flags without exposing host infrastructure.',
    ],
    codeSample: {
      filename: 'sandbox-policy.html',
      code: '<iframe\n  title="Learner Preview"\n  sandbox="allow-scripts"\n  srcDoc={compiledHtml}\n/>',
    },
  },
  {
    slug: 'sql-indexing-mental-model',
    title: 'The Postgres Indexing Mental Model Every Full-Stack Dev Needs',
    excerpt:
      'Understanding B-Tree vs. GIN indexes, selectivity, and why your query planner ignores an index on small or skewed tables.',
    category: 'Engineering',
    date: 'Nov 2026',
    readTime: '7 min read',
    author: 'PcCharm Academy',
    authorRole: 'Data Systems',
    body: [
      'Adding an index to every column slows down writes without guaranteeing faster reads. PostgreSQL chooses between sequential scans and index scans based on table statistics and row selectivity.',
      'Composite B-Tree indexes follow leftmost-prefix rules, while JSONB columns benefit from GIN indexes when querying nested keys.',
      'Always verify query plans with EXPLAIN ANALYZE before optimizing blindly.',
    ],
    codeSample: {
      filename: 'indexes.sql',
      code: 'CREATE INDEX CONCURRENTLY idx_enrollments_user_progress\n  ON public.enrollments (user_id, progress DESC);',
    },
  },
  {
    slug: 'evaluating-llm-workflows',
    title: 'Beyond Prompting: Deterministic Evals for Applied AI Workflows',
    excerpt:
      'How to treat LLM outputs like untrusted API responses using schemas, assertions, and regression test suites.',
    category: 'AI & Data',
    date: 'Oct 2026',
    readTime: '6 min read',
    author: 'PcCharm AI Forge',
    authorRole: 'Applied AI',
    body: [
      'Shipping an AI feature without automated evaluations is shipping blind. Even small prompt wording changes can silently break JSON formatting or edge-case behavior.',
      'Define a golden test dataset of 25–50 real inputs, validate outputs against strict TypeScript/JSON schemas, and measure pass rates across model updates.',
      'Pair deterministic code checks with human spot-reviews to keep latency, cost, and accuracy balanced.',
    ],
  },
];
