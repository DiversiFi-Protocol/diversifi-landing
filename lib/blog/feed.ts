import { BLOG_URL, SITE_NAME } from '../site';
import { escapeHtml } from './markdown';
import { getPosts, KINDS, rfc822Date, type Post } from './posts';

/* The blog's RSS feed and sitemap, written into the static export at /blog/feed.xml and /blog/sitemap.xml. */

export const BLOG_TITLE = `${SITE_NAME} blog`;
export const BLOG_DESCRIPTION = 'Press releases and posts from DiversiFi, the issuer of DFiUSD, the diversified USD stablecoin.';
export const FEED_URL = `${BLOG_URL}/feed.xml`;

const XML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
const xml = (text: string) => text.replace(/[&<>"']/g, ch => XML_ESCAPES[ch]);

/** RSS 2.0 with the full text of every post (content:encoded) and its own address (atom:link rel="self"). */
export function rssFeed(posts: Post[] = getPosts()): string {
  const item = (post: Post) => [
    '    <item>',
    `      <title>${xml(post.title)}</title>`,
    `      <link>${xml(post.url)}</link>`,
    `      <guid isPermaLink="true">${xml(post.url)}</guid>`,
    `      <pubDate>${rfc822Date(post.date)}</pubDate>`,
    `      <category>${KINDS[post.kind].label}</category>`,
    // Feed readers render <description> as HTML, so the plain-text summary is escaped as HTML before it is escaped as XML.
    `      <description>${xml(escapeHtml(post.summary))}</description>`,
    `      <content:encoded>${xml(post.feedHtml)}</content:encoded>`,
    '    </item>',
  ].join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">',
    '  <channel>',
    `    <title>${xml(BLOG_TITLE)}</title>`,
    `    <link>${xml(BLOG_URL)}/</link>`,
    `    <description>${xml(escapeHtml(BLOG_DESCRIPTION))}</description>`,
    '    <language>en</language>',
    `    <atom:link href="${xml(FEED_URL)}" rel="self" type="application/rss+xml"/>`,
    // The newest post's date, so the feed only changes when a post does.
    ...(posts.length ? [`    <lastBuildDate>${rfc822Date(posts[0].date)}</lastBuildDate>`] : []),
    ...posts.map(item),
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}

/** The blog's own sitemap (sitemaps.org), served at blog.diversifi.tech/sitemap.xml and named in that host's robots.txt. */
export function blogSitemap(posts: Post[] = getPosts()): string {
  const newest = posts[0]?.date;
  const newestOf = (kind: keyof typeof KINDS) => posts.find(post => post.kind === kind)?.date;
  const entry = (url: string, lastModified: string | undefined) =>
    `  <url>\n    <loc>${xml(url)}</loc>\n${lastModified ? `    <lastmod>${lastModified}</lastmod>\n` : ''}  </url>`;

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entry(`${BLOG_URL}/`, newest),
    ...Object.entries(KINDS).map(([kind, { path }]) => entry(`${BLOG_URL}/${path}`, newestOf(kind as keyof typeof KINDS))),
    ...posts.map(post => entry(post.url, post.date)),
    '</urlset>',
    '',
  ].join('\n');
}
