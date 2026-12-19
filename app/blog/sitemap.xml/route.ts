import { blogSitemap } from '@/lib/blog/feed';

// Written once at build time into the static export (out/blog/sitemap.xml); the Worker serves it at blog.diversifi.tech/sitemap.xml.
export const dynamic = 'force-static';

export function GET() {
  return new Response(blogSitemap(), { headers: { 'content-type': 'application/xml; charset=utf-8' } });
}
