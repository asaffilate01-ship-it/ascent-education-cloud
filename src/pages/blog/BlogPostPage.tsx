import { SITE_URL } from '@/lib/publicSeo';
import { Link, useParams, Navigate } from 'react-router-dom';
import { Calendar, Clock, ArrowLeft } from 'lucide-react';
import PublicNav from '@/components/PublicNav';
import PublicFooter from '@/components/PublicFooter';
import SocialShare from '@/components/SocialShare';
import Seo from '@/components/Seo';
import { BLOG_POSTS, getPost } from './posts';

export default function BlogPostPage() {
  const { slug } = useParams();
  const post = slug ? getPost(slug) : undefined;

  if (!post) return <Navigate to="/blog" replace />;

  const related = BLOG_POSTS.filter((p) => p.slug !== post.slug).slice(0, 3);

  const canonicalUrl = `${SITE_URL}/blog/${post.slug}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt,
    image: [new URL(post.cover, SITE_URL).href],
    mainEntityOfPage: canonicalUrl,
    publisher: { '@type': 'Organization', name: 'UniPathway Education (Pvt.) Ltd', url: SITE_URL },
    author: { '@type': 'Organization', name: post.author },
    datePublished: post.date,
    articleSection: post.category,
  };

  return (
    <div className="min-h-dvh bg-background">
      <Seo
        title={`${post.title} — UniPathway Blog`}
        description={post.excerpt}
        canonical={`/blog/${post.slug}`}
        type="article"
        image={post.cover}
        jsonLd={jsonLd}
      />
      <PublicNav />

      <main id="main-content" tabIndex={-1}>
      <article className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <Link to="/blog" className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1 mb-6">
          <ArrowLeft className="w-3.5 h-3.5" /> All articles
        </Link>

        <p className="text-xs font-semibold uppercase tracking-widest text-primary mb-2">{post.category}</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-foreground tracking-tight leading-tight">
          {post.title}
        </h1>

        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground mt-4">
          <span>By {post.author}</span>
          <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(post.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
          <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{post.readMinutes} min read</span>
        </div>

        <div className="aspect-[16/8] rounded-2xl overflow-hidden bg-muted mt-8">
          <img
            src={post.cover}
            alt={post.coverAlt}
            width={1280}
            height={640}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="prose prose-sm sm:prose-base max-w-none mt-8 text-foreground/80 space-y-5 leading-relaxed">
          <p className="text-lg font-medium text-foreground/90">{post.excerpt}</p>
          {post.body.map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </div>

        {post.guidanceLinks && (
          <section aria-labelledby="article-next-checks" className="mt-8 rounded-xl border border-border bg-card p-5">
            <h2 id="article-next-checks" className="font-bold">Check current guidance</h2>
            <ul className="mt-2 space-y-1">
              {post.guidanceLinks.map(({ label, to }) => (
                <li key={to} className="text-sm text-primary underline underline-offset-4">
                  {to.startsWith('/') ? <Link className="inline-block py-2" to={to}>{label}</Link> : <a className="inline-block py-2" href={to}>{label}</a>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-10 pt-6 border-t border-border">
          <SocialShare title={post.title} url={canonicalUrl} />
        </div>

        <aside className="mt-12">
          <h3 className="font-bold text-foreground mb-4">Related articles</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            {related.map((r) => (
              <Link
                key={r.slug}
                to={`/blog/${r.slug}`}
                className="rounded-xl border border-border bg-card p-4 hover:border-primary/40 transition-all"
              >
                <img src={r.cover} alt={r.coverAlt} loading="lazy" width={1280} height={720} className="mb-3 aspect-video w-full rounded-lg object-cover" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-primary">{r.category}</p>
                <p className="text-sm font-semibold text-foreground mt-1 line-clamp-3">{r.title}</p>
              </Link>
            ))}
          </div>
        </aside>
      </article>
      </main>
      <PublicFooter />
    </div>
  );
}
