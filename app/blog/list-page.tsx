import type { Metadata } from 'next';
import { BLOG_DESCRIPTION, BLOG_TITLE, FEED_URL } from '@/lib/blog/feed';
import { getPosts, KINDS, type Kind } from '@/lib/blog/posts';
import { BLOG_URL, OG_IMAGE, SITE_NAME } from '@/lib/site';
import { BlogShell, KindFilter, PostList } from './blog-shell';

/* The blog index (kind null) and its one-kind views, /press-releases and /posts on the blog host. */

const pageUrl = (kind: Kind | null) => (kind ? `${BLOG_URL}/${KINDS[kind].path}` : `${BLOG_URL}/`);

export function listMetadata(kind: Kind | null): Metadata {
  const title = kind ? `${KINDS[kind].plural} · ${BLOG_TITLE}` : `${BLOG_TITLE} · press releases and posts`;
  const description = kind ? `${KINDS[kind].plural} from DiversiFi, the issuer of DFiUSD, the diversified USD stablecoin.` : BLOG_DESCRIPTION;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: pageUrl(kind), types: { 'application/rss+xml': [{ url: FEED_URL, title: BLOG_TITLE }] } },
    openGraph: { type: 'website', url: pageUrl(kind), siteName: SITE_NAME, title, description, images: [OG_IMAGE] },
    twitter: { card: 'summary_large_image', site: '@0xDiversiFi', title, description, images: [OG_IMAGE.url] },
  };
}

export function ListPage({ kind }: { kind: Kind | null }) {
  const posts = getPosts().filter(post => !kind || post.kind === kind);
  return (
    <BlogShell
      rail={['BLOG', kind ? KINDS[kind].plural.toUpperCase() : 'PRESS RELEASES · POSTS']}
      heading={<h1 className="h1">{kind ? `${KINDS[kind].plural.toLowerCase()}.` : 'blog.'}</h1>}
    >
      <KindFilter current={kind} />
      <PostList posts={posts} empty={kind ? `No ${KINDS[kind].plural.toLowerCase()} yet.` : 'No posts yet.'} />
    </BlogShell>
  );
}
