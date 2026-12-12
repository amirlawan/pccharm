import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const PCCHARM_KNOWLEDGE = `
PcCharm™ Studio 2.0 Platform Map:
- Home (/): Platform overview, live learner stats, Career Tracks, and Ecosystem links.
- Academy (/academy): Full course catalog with Category chips, Difficulty filter (Beginner, Intermediate, Expert), Search, and Career Track roadmaps.
- Dashboard (/dashboard): Learner workspace with 3-step Path Personalization onboarding ("Retake Path Personalization"), "Recommended For You" courses, "Continue Where You Left Off", 30-day Activity Heatmap & Streak, Enrolled Courses, Quests, and Account & Customization (avatar image upload or URL, bio, GitHub/LinkedIn/Portfolio links, Public Handle, and "Make Skills Passport Public" toggle).
- Learning Studio (/learn/:courseId): Interactive 3-pane course viewer with module/lesson sidebar, rich formatted lessons, syntax-highlighted code blocks, built-in video player, Lesson Notes, Module Quizzes, and Live In-Browser Sandboxes:
  * Web Sandbox: HTML/CSS/JS live preview + DOM assertions
  * JavaScript Runner: Isolated Web Worker tests
  * Python 3.12: Pyodide WASM in-browser execution
  * SQL / PostgreSQL: PGlite WASM live SQL query tables
  * SecLab CTF: Interactive terminal (ls, cat, grep, whoami) + flag validation
- Certificates (/certificates): Earned certificates with QR verification codes, Print/PDF download, and "Add to LinkedIn" export.
- Credential Verification (/verify and /verify/:code): Public lookup to verify any certificate code.
- Public Skills Passport (/u/:username): Shareable public learner profile & verified credentials (enabled in Dashboard -> Account & Customization).
- Community (/community): Structured Cohort Channels (#general, #web-fullstack, #seclab-cyber, #ai-data-sql, #project-showcase, #career-prep) with Q&A threads, replies, upvotes, and Accepted Answers (no private 1-on-1 DMs).
- Engineering Notes (/blog): Technical articles and platform updates.
- Ecosystem (/aiforge, /seclab, /connect, /proservices): PcCharm ecosystem pillars & waitlists.
- Live Support (Help drawer -> Live Support tab): Direct ticket chat with PcCharm staff/moderators.
- Admin Control (/admin): Staff dashboard (Tracks, Courses, Lessons & Labs, Categories & Tags, Engineering Notes, Users & Roles, Enrollments, Waitlist & Leads, Announcements, Inbox & Live Support, Site Visuals & Themes, Settings).
`.trim();

const FORMAT_RULES = `
Response Formatting Rules:
- Always format your reply in clean, scannable Markdown.
- Use short \`###\` headings, bullet lists, or numbered steps instead of long paragraphs.
- Bold exact UI labels, buttons, or route names (e.g., **Academy**, \`/dashboard\`, **Account & Customization**).
- Wrap any code in fenced code blocks with a language tag (e.g., \`\`\`python).
- Be concise, accurate, and grounded in the PcCharm platform map and provided context. Never invent routes or features that do not exist.
`.trim();

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authorization = request.headers.get('Authorization');
    if (!authorization) {
      return new Response(JSON.stringify({ error: 'Authentication required' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authorization } } },
    );
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData?.user) {
      return new Response(JSON.stringify({ error: 'Invalid session' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await request.json();
    const mode = body.mode === 'instructor' ? 'instructor' : body.mode === 'quick_help' ? 'quick_help' : 'coach';
    const message = String(body.message || '').trim().slice(0, 6000);
    if (!message) {
      return new Response(JSON.stringify({ error: 'Message required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const groqKey = Deno.env.get('GROQ_API_KEY');
    if (!groqKey) {
      return new Response(JSON.stringify({ error: 'AI provider is not configured.' }), {
        status: 503,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Fetch live catalog summary so AI knows actual courses and tracks
    let liveCatalogSummary = '';
    if (mode === 'quick_help' || mode === 'coach') {
      const [coursesRes, tracksRes] = await Promise.all([
        supabase.from('courses').select('id, title, level, category').eq('is_published', true).limit(30),
        supabase.from('tracks').select('slug, title, role_outcome').eq('is_published', true).limit(12),
      ]);
      const courseList = (coursesRes.data || [])
        .map((c: { id: string; title: string; level?: string; category?: string }) =>
          `- ${c.title} (id: ${c.id}, ${c.level || 'All levels'}, ${c.category || 'General'})`
        )
        .join('\n');
      const trackList = (tracksRes.data || [])
        .map((t: { slug: string; title: string; role_outcome?: string }) =>
          `- ${t.title} (slug: ${t.slug}${t.role_outcome ? `, outcome: ${t.role_outcome}` : ''})`
        )
        .join('\n');
      if (trackList || courseList) {
        liveCatalogSummary = `\nLive Career Tracks:\n${trackList || 'None'}\n\nLive Published Courses:\n${courseList || 'None'}`;
      }
    }

    const context = typeof body.context === 'string' ? body.context.slice(0, 10000) : '';
    const rolePrompt =
      mode === 'instructor'
        ? 'You are an expert PcCharm instructional designer. Draft structured lesson outlines, quiz questions, starter code, and test cases ready for an instructor to review.'
        : mode === 'quick_help'
          ? 'You are PcCharm Quick Help. Guide learners and staff clearly across PcCharm routes, courses, labs, certificates, public passports, community, and live support.'
          : 'You are a PcCharm Learning Coach inside the Studio. Use Socratic hints, explain concepts clearly, and do not reveal a full lab solution unless the learner explicitly asks for it.';

    const systemPrompt = [
      rolePrompt,
      FORMAT_RULES,
      PCCHARM_KNOWLEDGE,
      liveCatalogSummary,
      context ? `Current Page / User Context:\n${context}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${groqKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: Deno.env.get('GROQ_MODEL') || 'llama-3.3-70b-versatile',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: message },
        ],
        temperature: mode === 'instructor' ? 0.3 : 0.45,
        max_tokens: 1200,
      }),
    });

    if (!response.ok) {
      const providerText = await response.text();
      console.error('Groq error', response.status, providerText);
      return new Response(JSON.stringify({ error: 'AI provider request failed.' }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const payload = await response.json();
    const answer = payload.choices?.[0]?.message?.content || 'I could not generate a response.';

    await supabase.from('ai_assistant_usage').insert({
      user_id: authData.user.id,
      mode,
      course_id: typeof body.courseId === 'string' ? body.courseId : null,
      lesson_id: typeof body.lessonId === 'string' ? body.lessonId : null,
      prompt_tokens: payload.usage?.prompt_tokens || 0,
      completion_tokens: payload.usage?.completion_tokens || 0,
    });

    return new Response(JSON.stringify({ answer }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error(error);
    return new Response(JSON.stringify({ error: 'Unexpected AI assistant error.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
