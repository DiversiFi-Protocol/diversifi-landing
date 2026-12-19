import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { BLOG_URL } from '../site';
import { escapeHtml, renderMarkdown } from './markdown';

/*
 * The blog's posts: one Markdown file per post in content/blog/, named <slug>.md, read at build time only (the Worker
 * never imports this module). The front matter format and the publishing steps are in docs/reference/blog.md.
 * Every problem in every post is collected and reported together, so one build names all of them.
 */

export const KINDS = {
  'press-release': { label: 'Press release', plural: 'Press releases', path: 'press-releases' },
  post: { label: 'Post', plural: 'Posts', path: 'posts' },
} as const;
export type Kind = keyof typeof KINDS;

export type Post = {
  slug: string;
  title: string;
  /** Publication date, YYYY-MM-DD. */
  date: string;
  kind: Kind;
  summary: string;
  /** The city part of a press release's dateline; the page adds the date. */
  dateline?: string;
  mediaContact?: { name: string; email: string };
  /** The rendered body, opening with the dateline when there is one, for the post page. */
  html: string;
  /** The same with absolute image addresses, for the RSS feed. */
  feedHtml: string;
  url: string;
};

const FIELDS = ['title', 'slug', 'date', 'kind', 'summary', 'dateline', 'media_contact_name', 'media_contact_email'] as const;
type Field = (typeof FIELDS)[number];
const REQUIRED: Field[] = ['title', 'slug', 'date', 'kind', 'summary'];
const PRESS_RELEASE_REQUIRED: Field[] = ['dateline', 'media_contact_name', 'media_contact_email'];
/** Paths the blog's own pages use, which no post may take. */
const RESERVED_SLUGS = new Set<string>(Object.values(KINDS).map(kind => kind.path));
const SLUG = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const EMAIL = /^[^\s@<>()",;]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

/** Where posts are read from: content/blog, or BLOG_CONTENT_DIR for a test build (see e2e/blog.test.mjs). */
const contentDir = () => path.resolve(process.cwd(), process.env.BLOG_CONTENT_DIR || 'content/blog');
const publicDir = () => path.resolve(process.cwd(), 'public');

export class BlogContentError extends Error {}

let loaded: Post[] | undefined;

/** Every post, newest first (same day: by slug). Throws a BlogContentError naming every problem when any post is invalid. */
export function getPosts(): Post[] {
  if (!loaded) loaded = loadPosts();
  return loaded;
}

export const postsOfKind = (kind: Kind) => getPosts().filter(post => post.kind === kind);

function loadPosts(): Post[] {
  const dir = contentDir();
  const relative = (file: string) => path.relative(process.cwd(), path.join(dir, file));
  if (!existsSync(dir)) throw new BlogContentError(`Blog content folder ${dir} does not exist.`);

  const problems: string[] = [];
  const posts: Post[] = [];
  for (const file of readdirSync(dir).sort()) {
    if (file === 'README.md') continue;
    const report = (line: number | null, message: string) => {
      const problem = `${relative(file)}${line ? `:${line}` : ''}: ${message}`;
      if (!problems.includes(problem)) problems.push(problem);
    };
    if (!file.endsWith('.md') || !statSync(path.join(dir, file)).isFile()) {
      report(null, 'only <slug>.md post files belong in this folder; images go in public/blog/');
      continue;
    }
    const post = parsePost(readFileSync(path.join(dir, file), 'utf8'), file.slice(0, -'.md'.length), report);
    if (post) posts.push(post);
  }

  if (problems.length) {
    throw new BlogContentError(`The blog has ${problems.length} problem${problems.length === 1 ? '' : 's'} in its posts:\n${problems.map(p => `  ${p}`).join('\n')}`);
  }
  return posts.sort((a, b) => (a.date === b.date ? a.slug.localeCompare(b.slug) : a.date < b.date ? 1 : -1));
}

function parsePost(raw: string, fileSlug: string, report: (line: number | null, message: string) => void): Post | null {
  const source = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const lines = source.split('\n');
  let ok = true;
  const fail = (line: number | null, message: string) => { ok = false; report(line, message); };

  // Control characters other than tab and newline cannot appear in the page's XML feed.
  lines.forEach((line, index) => { if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(line)) fail(index + 1, 'this line holds a control character'); });

  if (lines[0] !== '---') { fail(1, 'a post starts with a front matter block: a --- line, the fields, then another --- line'); return null; }
  const end = lines.indexOf('---', 1);
  if (end < 0) { fail(1, 'the front matter block is never closed with a --- line'); return null; }

  const fields = new Map<Field, string>();
  for (let index = 1; index < end; index++) {
    const line = lines[index];
    const lineNumber = index + 1;
    if (line.trim() === '' || line.startsWith('#')) continue;
    const match = /^([a-z_]+):(?:[ \t]+(.*))?$/.exec(line);
    if (!match) { fail(lineNumber, 'a front matter line is "field: value"'); continue; }
    const [, name, rawValue = ''] = match;
    if (!(FIELDS as readonly string[]).includes(name)) { fail(lineNumber, `unknown front matter field "${name}"; the fields are ${FIELDS.join(', ')}`); continue; }
    if (fields.has(name as Field)) { fail(lineNumber, `"${name}" is set twice`); continue; }
    const value = parseValue(rawValue.trim());
    if (value === null) { fail(lineNumber, `the value of "${name}" needs quotes: put it in "double quotes"`); continue; }
    if (value === '') { fail(lineNumber, `"${name}" is empty`); continue; }
    fields.set(name as Field, value);
  }

  const lineOf = (name: Field) => lines.findIndex((line, index) => index > 0 && index < end && line.startsWith(`${name}:`)) + 1 || 1;
  for (const name of REQUIRED) if (!fields.has(name)) fail(1, `the front matter is missing "${name}"`);

  const kind = fields.get('kind');
  if (kind !== undefined && !(kind in KINDS)) fail(lineOf('kind'), `kind is "${kind}"; it must be ${Object.keys(KINDS).join(' or ')}`);
  if (kind === 'press-release') {
    for (const name of PRESS_RELEASE_REQUIRED) if (!fields.has(name)) fail(1, `a press release needs "${name}"`);
  }
  if (fields.has('media_contact_name') !== fields.has('media_contact_email')) {
    fail(lineOf(fields.has('media_contact_name') ? 'media_contact_name' : 'media_contact_email'), 'a media contact needs both media_contact_name and media_contact_email');
  }

  const slug = fields.get('slug');
  if (slug !== undefined) {
    if (!SLUG.test(slug)) fail(lineOf('slug'), `slug "${slug}" must be lowercase words joined by hyphens, starting with a letter`);
    else if (RESERVED_SLUGS.has(slug)) fail(lineOf('slug'), `slug "${slug}" is the address of a blog page; choose another`);
    if (slug !== fileSlug) fail(lineOf('slug'), `slug "${slug}" must match the file name, ${fileSlug}.md`);
  }

  const date = fields.get('date');
  if (date !== undefined && !isCalendarDate(date)) fail(lineOf('date'), `date "${date}" must be a real date written YYYY-MM-DD`);

  const email = fields.get('media_contact_email');
  if (email !== undefined && !EMAIL.test(email)) fail(lineOf('media_contact_email'), `media_contact_email "${email}" is not an email address`);

  const body = lines.slice(end + 1).join('\n');
  if (body.trim() === '') fail(end + 2, 'the post has no text after its front matter');
  const rendered = renderMarkdown(body, end + 2, { publicFileExists: isPublicFile });
  for (const problem of rendered.problems) fail(problem.line, problem.message);

  if (!ok) return null;
  const name = fields.get('media_contact_name');
  const dateline = fields.get('dateline') && `${fields.get('dateline')}, ${formatDate(date!)}`;
  return {
    slug: slug!,
    title: fields.get('title')!,
    date: date!,
    kind: kind as Kind,
    summary: fields.get('summary')!,
    dateline: fields.get('dateline'),
    mediaContact: name ? { name, email: email! } : undefined,
    html: withDateline(rendered.html, dateline),
    feedHtml: withDateline(renderMarkdown(body, end + 2, { publicFileExists: isPublicFile, imageOrigin: BLOG_URL }).html, dateline),
    url: `${BLOG_URL}/${slug}`,
  };
}

/** Opens the text with its dateline, as press releases are set: "New York, December 19, 2026 - The first sentence". */
function withDateline(html: string, dateline: string | undefined): string {
  if (!dateline) return html;
  const lead = `<strong>${escapeHtml(dateline)}</strong>`;
  return html.startsWith('<p>') ? `<p>${lead} - ${html.slice('<p>'.length)}` : `<p>${lead}</p>\n${html}`;
}

/**
 * A front matter value: a "double-quoted" string (JSON escapes), a 'single-quoted' string ('' is a quote), or plain text.
 * Plain text that YAML would cut short or read as syntax (a leading indicator character, ": " or " #") must be quoted,
 * so YAML tools such as GitHub's file preview show the same value. Returns null for plain text that needs quotes.
 */
function parseValue(raw: string): string | null {
  if (raw.startsWith('"')) {
    try {
      const value: unknown = JSON.parse(raw);
      return typeof value === 'string' ? value.trim() : null;
    } catch {
      return null;
    }
  }
  if (raw.startsWith("'")) {
    const single = /^'((?:[^']|'')*)'$/.exec(raw);
    return single ? single[1].replace(/''/g, "'").trim() : null;
  }
  if (/^[-?:,[\]{}#&*!|>'"%@`]/.test(raw) && !/^-?\d/.test(raw)) return null;
  if (/: |\s#/.test(raw) || raw.endsWith(':')) return null;
  return raw;
}

function isCalendarDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const [year, month, day] = text.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function isPublicFile(file: string): boolean {
  const resolved = path.resolve(publicDir(), `.${file}`);
  return resolved.startsWith(publicDir() + path.sep) && existsSync(resolved) && statSync(resolved).isFile();
}

/* ---------- shared by the pages, the feed and the sitemap ---------- */

const LONG_DATE = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' });
/** 2026-12-19 → December 19, 2026. */
export const formatDate = (date: string) => LONG_DATE.format(new Date(`${date}T00:00:00Z`));
/** 2026-12-19 → Sat, 19 Dec 2026 00:00:00 GMT, the RFC 822 form RSS uses. */
export const rfc822Date = (date: string) => new Date(`${date}T00:00:00Z`).toUTCString();
/** A press release's full dateline: the city from the front matter, then the date. */
export const fullDateline = (post: Post) => (post.dateline ? `${post.dateline}, ${formatDate(post.date)}` : undefined);

/** JSON for a <script type="application/ld+json"> element: < > & and the line separators are escaped so no text can end the element. */
export const jsonForScript = (value: unknown) =>
  JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, ch => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`);
