import Link from "next/link";
import PhotoStudio from "@/components/PhotoStudio";
import CatalogSpecButton from "@/components/CatalogSpecButton";
import { SPEC_CATALOG } from "@/lib/spec";

const faqs = [
  {
    q: "照片会上传到服务器吗？",
    a: "人像的裁切、换底和压缩在浏览器本地完成，不会上传到一寸通服务器。选择截图识别时，截图会发送给腾讯云 OCR 读取文字。"
  },
  {
    q: "使用需要付费吗？",
    a: "目前免费使用，无需注册。"
  },
  {
    q: "做好后一定能通过审核吗？",
    a: "不能保证。不同报名系统还可能检查照片清晰度、拍摄时间和面部遮挡等要求，请按报名页面逐项核对。"
  },
  {
    q: "识别的规格不对怎么办？",
    a: "返回上一步修改要求，或点“语音输入或手动选规格”后手动选择。尺寸、底色和文件大小都可以再调整。"
  }
];

export default function HomePage() {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://auto-photo.vercel.app").replace(/\/$/, "");
  const softwareJsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "一寸通报名照处理",
    applicationCategory: "MultimediaApplication",
    operatingSystem: "Web",
    offers: { "@type": "Offer", price: "0", priceCurrency: "CNY", description: "限时免费体验" },
    description: "按报名要求自动裁切、换底色、压缩报名照。",
    featureList: ["截图识别报名要求", "语音输入", "指定像素裁切", "换白蓝红底", "压缩到指定KB"]
  };
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a }
    }))
  };
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "一寸通",
    url: siteUrl,
    inLanguage: "zh-CN"
  };

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([softwareJsonLd, websiteJsonLd, faqJsonLd]) }}
      />
      <PhotoStudio />

      <section className="spec-section" id="specs">
        <div className="section-heading spec-heading">
          <p className="section-kicker">常用规格参考</p>
          <h2>常见报名照规格</h2>
          <p>点选一个接近的规格即可。报名页面写明了尺寸、底色或文件大小时，请按原页面要求制作。</p>
        </div>
        <div className="catalog-grid">
          {SPEC_CATALOG.map((item) => (
            <CatalogSpecButton key={item.id} id={item.id} label={`${item.label}，${item.widthPx}乘${item.heightPx}像素`}>
              <div>
                <strong>{item.label}</strong>
                <p>{item.description}</p>
              </div>
              <span className="catalog-size">{item.widthPx}×{item.heightPx}</span>
            </CatalogSpecButton>
          ))}
        </div>
      </section>

      <section className="how-section">
        <div className="section-heading">
          <p className="section-kicker">制作流程</p>
          <h2>从报名要求到照片文件</h2>
        </div>
        <div className="how-grid">
          <article>
            <span>01</span>
            <h3>核对照片规格</h3>
            <p>粘贴文字或上传报名截图，确认照片尺寸、背景色和文件大小。</p>
          </article>
          <article>
            <span>02</span>
            <h3>上传并调整照片</h3>
            <p>按选定尺寸裁切，需要时更换背景色，再压缩到指定文件大小。</p>
          </article>
          <article>
            <span>03</span>
            <h3>检查后下载</h3>
            <p>下载前查看照片尺寸、文件大小和背景色，再按报名页面要求确认。</p>
          </article>
        </div>
      </section>

      <section className="seo-guides">
        <div>
          <p className="section-kicker">常见问题与尺寸教程</p>
          <h2>照片尺寸与制作说明</h2>
        </div>
        <div className="guide-links">
          <Link href="/guides/295x413-photo">295×413 照片怎么制作<em>→</em></Link>
          <Link href="/guides/photo-under-100kb">报名照片怎么压到 100KB 以下<em>→</em></Link>
          <Link href="/guides/one-inch-photo">一寸照片尺寸与底色说明<em>→</em></Link>
          <Link href="/guides/white-background-id-photo">怎么制作白底证件照<em>→</em></Link>
        </div>
      </section>

      <section className="faq-section" id="faq">
        <div className="section-heading faq-heading">
          <p className="section-kicker">使用前了解</p>
          <h2>常见问题</h2>
          <p>关于照片处理、截图识别和下载的说明。</p>
        </div>
        <div className="faq-list">
          {faqs.map((item) => (
            <details key={item.q} open={item.q === faqs[0].q}>
              <summary>{item.q}<i>+</i></summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="final-cta">
        <p>按报名页面要求准备照片</p>
        <h2>开始制作报名照</h2>
        <Link href="#studio" className="button inverse">开始制作 <span>→</span></Link>
      </section>
    </main>
  );
}
