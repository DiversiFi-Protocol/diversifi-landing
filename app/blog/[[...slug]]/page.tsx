import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPosts } from '@/lib/blog/posts';
import { ListPage, listMetadata } from '../list-page';
import { findPost, PostPage, postMetadata } from '../post-page';

/*
 * The blog index (/blog, no slug) and every post (/blog/<slug>) share this one route because Next.js refuses an empty
 * generateStaticParams under output: 'export', and the blog has no posts until its first one is published. The index is
 * always generated, so the build passes with no posts.
 */

// Only the index and the posts in content/blog exist; any other path is the 404 page.
export const dynamicParams = false;

export function generateStaticParams(): { slug: string[] }[] {
  return [{ slug: [] }, ...getPosts().map(post => ({ slug: [post.slug] }))];
}

type Props = { params: Promise<{ slug?: string[] }> };

async function routeOf(params: Props['params']) {
  const { slug = [] } = await params;
  if (slug.length === 0) return { index: true as const };
  const post = slug.length === 1 ? findPost(slug[0]) : undefined;
  if (!post) notFound();
  return { index: false as const, post };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const route = await routeOf(params);
  return route.index ? listMetadata(null) : postMetadata(route.post);
}

export default async function BlogPage({ params }: Props) {
  const route = await routeOf(params);
  return route.index ? <ListPage kind={null} /> : <PostPage post={route.post} />;
}
