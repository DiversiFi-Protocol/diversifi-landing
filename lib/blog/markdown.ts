/*
 * The blog's Markdown renderer: a restricted subset of CommonMark, rendered to HTML at build time, with no dependency.
 * Every character of the source is escaped unless it is part of a construct below, so a post can never carry HTML of its
 * own, and anything outside the subset is reported as a problem instead of being guessed at. The list of what is
 * supported is in docs/reference/blog.md ("Markdown").
 *
 * Blocks: paragraphs (lines joined; a trailing backslash is a line break), ## to #### headings, - * + and 1. lists one
 * level deep, > quotes of plain paragraphs, ``` fences, and --- rules.
 * Inline: \ escapes, `code`, *em* and _em_, **strong**, [text](https://...), ![alt](/file), <https://autolinks>, and
 * bare https:// and email addresses, which become links.
 * Links are full addresses: a post is served at blog.diversifi.tech/<slug> and, on preview hosts, at /blog/<slug>, so a
 * path such as /faq would point at a different page on each. Images are files from public/, which every host serves at
 * the same path.
 */

export type MarkdownProblem = { line: number; message: string };

export type RenderOptions = {
  /** True when `path` (an absolute path such as /blog/chart.png) is a file the site serves from public/. */
  publicFileExists: (path: string) => boolean;
  /** Prefixed to image paths, for HTML read away from the site (the RSS feed); pages keep the paths as written. */
  imageOrigin?: string;
};
type Context = RenderOptions & { problems: MarkdownProblem[] };
/** The file line of an offset in the text being rendered. */
type LineOf = (offset: number) => number;

const HTML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (text: string) => text.replace(/[&<>"']/g, ch => HTML_ESCAPES[ch]);

const RULE = /^(?:-[ \t]*){3,}$|^(?:\*[ \t]*){3,}$|^(?:_[ \t]*){3,}$/;
const INDENTED = /^ {4,}|^\t/;

/**
 * Renders `source`, whose first line is line `firstLine` of its file, and returns the HTML with every problem found,
 * each naming its file line. The HTML is only meant to be used when there are no problems.
 */
export function renderMarkdown(source: string, firstLine: number, options: RenderOptions): { html: string; problems: MarkdownProblem[] } {
  const ctx: Context = { ...options, problems: [] };
  const lines = source.split('\n').map(line => line.replace(/[ \t]+$/, ''));
  const problem = (index: number, message: string) => ctx.problems.push({ line: firstLine + index, message });
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (line === '') { i++; continue; }

    if (INDENTED.test(line)) {
      problem(i, 'indented text is not supported (indented code or a nested list); use a ``` fence for code and keep lists one level deep');
      i++;
      continue;
    }
    if (/^ {1,3}\S/.test(line)) {
      problem(i, 'start this line at the beginning of the line, without spaces');
      i++;
      continue;
    }

    if (line.startsWith('```')) {
      const fence = /^```([A-Za-z0-9_+-]*)$/.exec(line);
      if (!fence) { problem(i, 'a code fence opens with ``` and an optional language name only'); i++; continue; }
      const start = i;
      const body: string[] = [];
      i++;
      while (i < lines.length && lines[i] !== '```') body.push(lines[i++]);
      if (i >= lines.length) { problem(start, 'this ``` code fence is never closed'); break; }
      i++;
      const language = fence[1] ? ` data-language="${escapeHtml(fence[1].toLowerCase())}"` : '';
      out.push(`<pre${language}><code>${escapeHtml(body.join('\n'))}</code></pre>`);
      continue;
    }

    const heading = /^(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2] ?? '';
      if (level === 3 && text === '') problem(i, 'a press release page adds the ### end mark itself; remove this line');
      else if (text === '') problem(i, 'this heading has no text');
      else if (level === 1) problem(i, 'the post title comes from the front matter; start body sections at ##');
      else if (level > 4) problem(i, 'headings go down to #### only');
      else {
        const at = i;
        out.push(`<h${level}>${inline(text, 0, ctx, () => firstLine + at)}</h${level}>`);
      }
      i++;
      continue;
    }

    if (RULE.test(line)) {
      out.push('<hr>');
      i++;
      continue;
    }

    if (line.startsWith('>')) {
      const paragraphs: string[] = [];
      let paragraph: string[] = [];
      let paragraphStart = i;
      const flush = () => {
        if (paragraph.length) paragraphs.push(`<p>${paragraphHtml(paragraph, firstLine + paragraphStart, ctx)}</p>`);
        paragraph = [];
      };
      for (; i < lines.length && lines[i].startsWith('>'); i++) {
        const quoted = lines[i].replace(/^> ?/, '');
        if (quoted === '') { flush(); continue; }
        if (quoted.startsWith('>')) { problem(i, 'quotes inside quotes are not supported'); continue; }
        if (isBlockStart(quoted)) { problem(i, 'a quote holds plain paragraphs only, not headings, lists, fences or rules'); continue; }
        if (!paragraph.length) paragraphStart = i;
        paragraph.push(quoted);
      }
      flush();
      out.push(`<blockquote>${paragraphs.join('')}</blockquote>`);
      continue;
    }

    const first = listItem(line);
    if (first) {
      const items: { lines: string[]; start: number }[] = [];
      while (i < lines.length) {
        const current = lines[i];
        const item = listItem(current);
        if (item && item.ordered === first.ordered) { items.push({ lines: [item.text], start: i }); i++; continue; }
        if (item) break;
        if (current === '') {
          // A blank line ends the list unless the next item of the same list follows it.
          let ahead = i + 1;
          while (ahead < lines.length && lines[ahead] === '') ahead++;
          const following = ahead < lines.length ? listItem(lines[ahead]) : null;
          if (following && following.ordered === first.ordered) { i = ahead; continue; }
          break;
        }
        if (/^ {2,3}\S/.test(current)) {
          if (listItem(current.trim())) problem(i, 'nested lists are not supported; keep lists one level deep');
          else items[items.length - 1].lines.push(current.trim());
          i++;
          continue;
        }
        if (interruptsParagraph(current) || INDENTED.test(current)) break;
        // A line straight after an item, not indented, continues that item, as in CommonMark.
        items[items.length - 1].lines.push(current);
        i++;
      }
      const tag = first.ordered ? 'ol' : 'ul';
      const start = first.ordered && first.number !== 1 ? ` start="${first.number}"` : '';
      out.push(`<${tag}${start}>${items.map(item => `<li>${paragraphHtml(item.lines, firstLine + item.start, ctx)}</li>`).join('')}</${tag}>`);
      continue;
    }

    if (line.startsWith('|')) {
      problem(i, 'tables are not supported');
      i++;
      continue;
    }

    // A paragraph runs to a blank line or to the start of another block.
    const start = i;
    const paragraph: string[] = [];
    while (i < lines.length && lines[i] !== '') {
      const current = lines[i];
      if (/^(?:=+|-+)$/.test(current)) {
        problem(i, 'underlined headings are not supported; use ## for a heading, or a blank line before --- for a rule');
        i++;
        continue;
      }
      if (interruptsParagraph(current)) break;
      paragraph.push(current);
      i++;
    }
    out.push(`<p>${paragraphHtml(paragraph, firstLine + start, ctx)}</p>`);
  }

  return { html: out.join('\n'), problems: ctx.problems };
}

/** A line that starts a block of its own, ending a paragraph or list item before it. */
function isBlockStart(line: string): boolean {
  return line.startsWith('```') || line.startsWith('>') || line.startsWith('|') || /^#{1,6}(?:[ \t]|$)/.test(line) || RULE.test(line) || !!listItem(line);
}

/** As in CommonMark, a numbered line interrupts a paragraph only when it is 1., so "2026. was a year" stays text. */
function interruptsParagraph(line: string): boolean {
  const item = listItem(line);
  return isBlockStart(line) && !(item?.ordered && item.number !== 1);
}

function listItem(line: string): { ordered: boolean; number: number; text: string } | null {
  const bullet = /^[-*+][ \t]+(\S.*)$/.exec(line);
  if (bullet) return { ordered: false, number: 0, text: bullet[1] };
  const numbered = /^(\d{1,9})[.)][ \t]+(\S.*)$/.exec(line);
  if (numbered) return { ordered: true, number: Number(numbered[1]), text: numbered[2] };
  return null;
}

/** Renders a paragraph's lines, which start at file line `firstLine`, as one run of inline text. */
function paragraphHtml(lines: string[], firstLine: number, ctx: Context): string {
  const text = lines.map(line => line.trim()).join('\n');
  return inline(text, 0, ctx, offset => firstLine + (text.slice(0, offset).match(/\n/g)?.length ?? 0));
}

/* ---------- inline ---------- */

const ASCII_PUNCTUATION = /[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/;
const BARE_URL = /^https?:\/\/[^\s<>]+/;
const EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;
const backtickRun = (text: string, at: number) => /^`*/.exec(text.slice(at))![0].length;

/**
 * Renders inline Markdown. `base` is the offset of `text` within the text `lineOf` measures, so a problem inside
 * emphasis or a link still names its own line.
 */
function inline(text: string, base: number, ctx: Context, lineOf: LineOf, inLink = false): string {
  let html = '';
  let at = 0;
  const problem = (message: string) => ctx.problems.push({ line: lineOf(base + at), message });

  while (at < text.length) {
    const ch = text[at];
    const rest = text.slice(at);
    const before = at > 0 ? text[at - 1] : '';

    if (ch === '\\' && text[at + 1] === '\n') {
      html += '<br>\n';
      at += 2;
      continue;
    }
    if (ch === '\\' && at + 1 < text.length && ASCII_PUNCTUATION.test(text[at + 1])) {
      html += escapeHtml(text[at + 1]);
      at += 2;
      continue;
    }

    if (ch === '`') {
      const run = backtickRun(text, at);
      const close = findBacktickRun(text, at + run, run);
      if (close < 0) { html += '`'.repeat(run); at += run; continue; }
      let code = text.slice(at + run, close).replace(/\n/g, ' ');
      if (code.length > 1 && code.startsWith(' ') && code.endsWith(' ') && code.trim() !== '') code = code.slice(1, -1);
      html += `<code>${escapeHtml(code)}</code>`;
      at = close + run;
      continue;
    }

    if (ch === '!' && text[at + 1] === '[') {
      const image = parseLink(text, at + 1);
      if (image && 'broken' in image) problem(BROKEN_LINK);
      else if (image) {
        const alt = image.label.trim();
        if (!alt) problem('an image needs alt text: ![what the image shows](/path)');
        // No backslash: browsers read /\host as //host, an address on another site.
        if (!/^\/(?!\/)[^\s\\]*$/.test(image.url)) problem(`an image must be a file this site serves, starting with / (got "${image.url}")`);
        else if (!ctx.publicFileExists(safeDecode(image.url))) problem(`the image ${image.url} is not a file in public/`);
        html += `<img src="${escapeHtml((ctx.imageOrigin ?? '') + image.url)}" alt="${escapeHtml(unescapeMarkdown(alt))}" loading="lazy" decoding="async">`;
        at = image.end;
        continue;
      }
    }

    if (ch === '[') {
      const link = parseLink(text, at);
      if (link && 'broken' in link) problem(BROKEN_LINK);
      else if (link) {
        if (inLink) problem('a link cannot sit inside another link');
        if (!isAllowedLinkUrl(link.url)) problem(`a link must be a full address starting with https://, http:// or mailto: (got "${link.url}"); write site pages in full, such as https://diversifi.tech/faq`);
        html += `<a href="${escapeHtml(link.url)}">${inline(link.label, base + at + 1, ctx, lineOf, true)}</a>`;
        at = link.end;
        continue;
      }
    }

    if (ch === '<') {
      const autolink = /^<((?:https?:\/\/|mailto:)[^\s<>]+)>/.exec(rest);
      if (autolink) {
        html += `<a href="${escapeHtml(autolink[1])}">${escapeHtml(autolink[1].replace(/^mailto:/, ''))}</a>`;
        at += autolink[0].length;
        continue;
      }
      if (/^<[A-Za-z!/?]/.test(rest)) problem('raw HTML is not allowed in posts; write it in Markdown, or escape the < as \\<');
      html += '&lt;';
      at++;
      continue;
    }

    if (ch === '&' && /^&(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);/i.test(rest)) {
      problem('HTML entities such as &amp; or &nbsp; are not allowed; type the character itself');
    }

    if (ch === '*' || ch === '_') {
      const emphasis = parseEmphasis(text, at);
      if (emphasis) {
        const inner = inline(text.slice(emphasis.innerStart, emphasis.innerEnd), base + emphasis.innerStart, ctx, lineOf, inLink);
        html += emphasis.size === 3 ? `<strong><em>${inner}</em></strong>` : emphasis.size === 2 ? `<strong>${inner}</strong>` : `<em>${inner}</em>`;
        at = emphasis.end;
        continue;
      }
      // An unmatched run stays as typed, and is skipped whole so none of its characters opens emphasis either.
      let run = 0;
      while (text[at + run] === ch) run++;
      html += ch.repeat(run);
      at += run;
      continue;
    }

    if (!inLink && ch === 'h' && (before === '' || /[\s(]/.test(before))) {
      const url = BARE_URL.exec(rest);
      if (url) {
        const address = trimUrl(url[0]);
        html += `<a href="${escapeHtml(address)}">${escapeHtml(address)}</a>`;
        at += address.length;
        continue;
      }
    }
    if (!inLink && /[A-Za-z0-9]/.test(ch) && !/[A-Za-z0-9._%+-]/.test(before)) {
      const email = EMAIL.exec(rest);
      if (email) {
        html += `<a href="mailto:${escapeHtml(email[0])}">${escapeHtml(email[0])}</a>`;
        at += email[0].length;
        continue;
      }
    }

    html += escapeHtml(ch);
    at++;
  }
  return html;
}

/** The index of the next run of exactly `length` backticks at or after `from`, or -1. */
function findBacktickRun(text: string, from: number, length: number): number {
  let at = text.indexOf('`', from);
  while (at >= 0) {
    const run = backtickRun(text, at);
    if (run === length) return at;
    at = text.indexOf('`', at + run);
  }
  return -1;
}

/**
 * `[label](url)` starting at `open` (the [), with brackets in the label and parentheses in the address balanced, as in
 * CommonMark. Null when the brackets are not followed by `(`; `broken` when an address follows but holds a space (as a
 * link title would) or is never closed.
 */
function parseLink(text: string, open: number): { label: string; url: string; end: number } | { broken: true } | null {
  let depth = 0;
  let at = open;
  for (; at < text.length; at++) {
    const ch = text[at];
    if (ch === '\\') { at++; continue; }
    if (ch === '`') {
      const run = backtickRun(text, at);
      const close = findBacktickRun(text, at + run, run);
      at = (close >= 0 ? close + run : at + run) - 1;
      continue;
    }
    if (ch === '[') depth++;
    if (ch === ']' && --depth === 0) break;
  }
  if (at >= text.length || text[at + 1] !== '(') return null;
  let parentheses = 0;
  let close = at + 2;
  for (; close < text.length; close++) {
    const ch = text[close];
    if (/\s/.test(ch)) return { broken: true };
    if (ch === '(') parentheses++;
    else if (ch === ')' && parentheses-- === 0) break;
  }
  if (close >= text.length) return { broken: true };
  return { label: text.slice(open + 1, at), url: text.slice(at + 2, close), end: close + 1 };
}

const BROKEN_LINK = 'a link is [text](address) with one full address and nothing else in the parentheses';

const isAllowedLinkUrl = (url: string) => /^https?:\/\/[^\s/]+\.[^\s/]+/.test(url) || /^mailto:[^\s@]+@[^\s@]+$/.test(url);

/**
 * `*em*`, `_em_`, `**strong**` or `***both***` starting at `open`, or null. An opener must be followed by a non-space and
 * a closer preceded by one; underscores must also sit at word edges, so snake_case_names stay as written.
 */
function parseEmphasis(text: string, open: number): { size: number; innerStart: number; innerEnd: number; end: number } | null {
  const ch = text[open];
  const runAt = (at: number) => { let n = 0; while (text[at + n] === ch) n++; return n; };
  const isWord = (c: string | undefined) => !!c && /[A-Za-z0-9]/.test(c);
  const size = runAt(open);
  if (size > 3 || !text[open + size] || /\s/.test(text[open + size])) return null;
  if (ch === '_' && isWord(text[open - 1])) return null;
  for (let at = open + size; at < text.length; at++) {
    const c = text[at];
    if (c === '\\') { at++; continue; }
    if (c === '`') {
      const run = backtickRun(text, at);
      const close = findBacktickRun(text, at + run, run);
      at = (close >= 0 ? close + run : at + run) - 1;
      continue;
    }
    if (c !== ch) continue;
    const closing = runAt(at);
    if (closing === size && at > open + size && !/\s/.test(text[at - 1]) && !(ch === '_' && isWord(text[at + size]))) {
      return { size, innerStart: open + size, innerEnd: at, end: at + size };
    }
    at += closing - 1;
  }
  return null;
}

/** Drops punctuation a sentence puts after an address, and a closing parenthesis the address did not open. */
function trimUrl(url: string): string {
  let trimmed = url;
  for (;;) {
    const last = trimmed[trimmed.length - 1];
    const unbalanced = last === ')' && (trimmed.match(/\)/g)?.length ?? 0) > (trimmed.match(/\(/g)?.length ?? 0);
    if (!/[.,;:!?'"*_]/.test(last) && !unbalanced) return trimmed;
    trimmed = trimmed.slice(0, -1);
  }
}

const unescapeMarkdown = (text: string) => text.replace(/\\([!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~])/g, '$1');

function safeDecode(path: string): string {
  try { return decodeURI(path); } catch { return path; }
}
