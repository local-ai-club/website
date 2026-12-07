import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Rss } from "lucide-react";
import type { Metadata } from "next";

import "@/components/docs/docs-layout.css";
import "@/components/blog/blog-layout.css";
import { BlogAuthorCard } from "@/components/blog/blog-author-card";
import { DocsOutline } from "@/components/docs/docs-outline";
import { ReadingProgress } from "@/components/site/reading-progress";
import { JsonLd } from "@/components/ui/json-ld";
import { TopicMarkdown } from "@/components/ui/markdown";
import { formatFullDate } from "@/lib/format";
import { SITE, SITE_URL } from "@/lib/site";
import { getBlogAuthor } from "@/modules/blog/authors";
import { formatIssueNumber } from "@/modules/blog/parse";
import { getAdjacentBlogPosts, getBlogPost, listBlogSlugs } from "@/modules/blog/posts";
import { extractHeadings } from "@/modules/content/markdown";

type Props = PageProps<"/blog/[slug]">;

export async function generateStaticParams() {
  const posts = await listBlogSlugs();
  return posts.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogPost(slug);
  if (!post) return { title: "没有找到这篇文章", robots: { index: false } };

  const canonical = `/blog/${post.slug}`;
  return {
    metadataBase: new URL(SITE_URL),
    title: post.title,
    description: post.description,
    alternates: {
      canonical,
      types: {
        "application/rss+xml": `${SITE_URL}/blog/feed.xml`,
      },
    },
    openGraph: {
      type: "article",
      locale: "zh_CN",
      siteName: SITE.name,
      url: `${SITE_URL}${canonical}`,
      title: post.title,
      description: post.description,
      publishedTime: post.publishedAt.toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      authors: [post.author],
      tags: post.tags,
    },
  };
}

const TITLE_PHRASE_RE =
  /([A-Za-z0-9][A-Za-z0-9._+-]*(?:\s+[A-Za-z0-9][A-Za-z0-9._+-]*){1,2}|(?<=\s)[\p{Script=Han}]{2,4}(?=\s))/gu;

function renderTitle(title: string) {
  return title.split(TITLE_PHRASE_RE).map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = await getBlogPost(slug);
  if (!post) notFound();

  const { newer, older } = await getAdjacentBlogPosts(slug);
  const authorProfile = getBlogAuthor(post.author);
  const authorSameAs = [authorProfile?.github, authorProfile?.x, authorProfile?.website].filter(
    (item): item is string => Boolean(item),
  );
  const headings = extractHeadings(post.body);
  const publishedDay = formatFullDate(post.publishedAt);
  const updatedDay = formatFullDate(post.updatedAt);
  const showUpdated = updatedDay !== publishedDay;
  const hasAdjacent = Boolean(older || newer);

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    author: {
      "@type": "Person",
      name: authorProfile?.name ?? post.author,
      ...(authorProfile?.github ? { url: authorProfile.github } : {}),
      ...(authorSameAs.length > 0 ? { sameAs: authorSameAs } : {}),
    },
    publisher: {
      "@type": "Organization",
      name: SITE.name,
      url: SITE_URL,
    },
    datePublished: post.publishedAt.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    mainEntityOfPage: `${SITE_URL}/blog/${post.slug}`,
    keywords: post.tags.join(", "),
  };

  return (
    <>
      <JsonLd data={articleLd} />
      <ReadingProgress />

      <div className="blog-route blog-shell">
        <header data-header-banner className="blog-header">
          <div className="blog-header__top">
            <nav aria-label="面包屑">
              <ol className="flex flex-wrap items-center gap-1.5 font-mono text-xs leading-5 text-ink-3">
                <li>
                  <Link href="/blog" className="hover:text-ink">
                    博客
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li aria-current="page" className="text-ink">
                  {formatIssueNumber(post.issueNumber)}
                </li>
              </ol>
            </nav>

            <span className="blog-header__kicker">原创博客</span>
          </div>

          <h1 className="blog-header__title">{renderTitle(post.title)}</h1>
          <p className="blog-header__summary">{post.summary}</p>

          <div className="blog-header__meta">
            <dl className="blog-meta-strip" aria-label="文章信息">
              <div className="blog-meta-strip__item">
                <dt>作者</dt>
                <dd>
                  {authorProfile ? (
                    <a href="#article-author" className="blog-meta-strip__link">
                      {authorProfile.name}
                    </a>
                  ) : (
                    post.author
                  )}
                </dd>
              </div>
              <div className="blog-meta-strip__item">
                <dt>发布</dt>
                <dd>
                  <time dateTime={post.publishedAt.toISOString()}>{publishedDay}</time>
                </dd>
              </div>
              {showUpdated && (
                <div className="blog-meta-strip__item">
                  <dt>更新</dt>
                  <dd>
                    <time dateTime={post.updatedAt.toISOString()}>{updatedDay}</time>
                  </dd>
                </div>
              )}
              <div className="blog-meta-strip__item">
                <dt>阅读</dt>
                <dd>约 {post.readingMinutes} 分钟</dd>
              </div>
            </dl>

            {post.tags.length > 0 && (
              <ul className="blog-header__tags" aria-label="文章标签">
                {post.tags.map((tag) => (
                  <li
                    key={tag}
                    className="border border-rule px-2 py-0.5 font-mono text-[11px] leading-5 tracking-[0.06em] text-ink-3"
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </header>

        <div className="blog-grid mt-8">
          <article className="blog-article-main">
            <TopicMarkdown markdown={post.body} assetBasePath={`/blog/${post.slug}`} />

            {authorProfile && <BlogAuthorCard author={authorProfile} />}

            <footer className="blog-footer">
              <div className="blog-footer__bar">
                <Link href="/blog" className="blog-footer__back">
                  <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />
                  <span>返回博客列表</span>
                </Link>

                <a href="/blog/feed.xml" className="blog-footer__rss">
                  <Rss size={13} strokeWidth={1.5} aria-hidden="true" />
                  <span>订阅博客 RSS · /blog/feed.xml</span>
                </a>
              </div>

              {hasAdjacent && (
                <nav aria-label="文章导航" className="blog-pager">
                  {older ? (
                    <Link href={`/blog/${older.slug}`} className="blog-pager__card group">
                      <span className="block font-mono text-[11px] leading-4 tracking-[0.14em] text-ink-3">
                        上一篇 · {formatIssueNumber(older.issueNumber)}
                      </span>
                      <span className="mt-1.5 block text-sm leading-6 text-ink group-hover:text-seal group-hover:underline">
                        {older.title}
                      </span>
                    </Link>
                  ) : (
                    <span aria-hidden="true" />
                  )}

                  {newer && (
                    <Link href={`/blog/${newer.slug}`} className="blog-pager__card blog-pager__card--next group">
                      <span className="block font-mono text-[11px] leading-4 tracking-[0.14em] text-ink-3">
                        下一篇 · {formatIssueNumber(newer.issueNumber)}
                      </span>
                      <span className="mt-1.5 block text-sm leading-6 text-ink group-hover:text-seal group-hover:underline">
                        {newer.title}
                      </span>
                    </Link>
                  )}
                </nav>
              )}
            </footer>
          </article>

          <DocsOutline headings={headings} />
        </div>
      </div>
    </>
  );
}
