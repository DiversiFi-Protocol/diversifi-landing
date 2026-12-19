import { rssFeed } from '@/lib/blog/feed';

// Written once at build time into the static export (out/blog/feed.xml); the Worker serves it at blog.diversifi.tech/feed.xml.
export const dynamic = 'force-static';

export function GET() {
  return new Response(rssFeed(), { headers: { 'content-type': 'application/rss+xml; charset=utf-8' } });
}
