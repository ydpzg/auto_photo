import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GUIDES, getGuide } from "@/lib/guides";
import { getSpec } from "@/lib/spec";

export function generateStaticParams() {
  return GUIDES.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) return {};
  return {
    title: guide.title,
    description: guide.description,
    alternates: { canonical: `/guides/${guide.slug}` },
    openGraph: { title: guide.title, description: guide.description, type: "article" }
  };
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) notFound();
  const spec = getSpec(guide.relatedSpecId);
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: guide.title,
      description: guide.description,
      inLanguage: "zh-CN",
      author: { "@type": "Organization", name: "一寸通" }
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: guide.faq.map((item) => ({
        "@type": "Question",
        name: item.q,
        acceptedAnswer: { "@type": "Answer", text: item.a }
      }))
    }
  ];

  return (
    <main className="guide-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="guide-hero">
        <p className="section-kicker">{guide.kicker}</p>
        <h1>{guide.title}</h1>
        <p>{guide.intro}</p>
      </header>
      <article className="guide-content">
        {guide.sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            {section.paragraphs?.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            {section.bullets && (
              <ul>
                {section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
              </ul>
            )}
          </section>
        ))}
        <section>
          <h2>常见问题</h2>
          {guide.faq.map((item) => (
            <details key={item.q}>
              <summary><strong>{item.q}</strong></summary>
              <p>{item.a}</p>
            </details>
          ))}
        </section>
        <div className="guide-cta">
          <div>
            <h2>直接按这个规格做一张</h2>
            <p>{spec.label} · {spec.widthPx}×{spec.heightPx}px · {spec.maxKb ? `≤${spec.maxKb}KB` : "按原文"}</p>
          </div>
          <Link href="/#studio" className="button primary">开始制作 →</Link>
        </div>
        <nav className="related-links" aria-label="相关教程">
          {guide.related.map((relatedSlug) => {
            const related = getGuide(relatedSlug);
            return related ? <Link key={relatedSlug} href={`/guides/${relatedSlug}`}>{related.kicker}</Link> : null;
          })}
          <Link href="/">返回首页</Link>
        </nav>
      </article>
    </main>
  );
}
