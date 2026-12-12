import { describe, it, expect } from 'vitest';
import { sanitizeLessonHtml } from './sanitize';

describe('sanitizeLessonHtml', () => {
  it('strips script tags and inline event handlers while keeping safe markup', () => {
    const dirty =
      '<h2>HTML Intro</h2><p onclick="alert(1)">Hello</p><script>alert("xss")</script><pre><code>&lt;h1&gt;Hi&lt;/h1&gt;</code></pre>';
    const clean = sanitizeLessonHtml(dirty);

    expect(clean).toContain('<h2>HTML Intro</h2>');
    expect(clean).toContain('<pre><code>');
    expect(clean).not.toContain('<script>');
    expect(clean).not.toContain('onclick');
  });

  it('returns empty string for null or undefined input', () => {
    expect(sanitizeLessonHtml(null)).toBe('');
    expect(sanitizeLessonHtml(undefined)).toBe('');
  });
});
