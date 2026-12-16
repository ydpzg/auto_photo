import Link from "next/link";
import PhotoStudio from "@/components/PhotoStudio";
import CatalogSpecButton from "@/components/CatalogSpecButton";
import { SPEC_CATALOG } from "@/lib/spec";

const faqs = [
  {
    q: "照片会上传到你们服务器吗？",
    a: "默认不会。裁切、换底色、压缩都在浏览器本地完成。只有你主动提交截图识别要求时，截图里的文字会经过腾讯云 OCR，不包含人脸。"
  },
  {
    q: "现在需要付费吗？",
    a: "目前是限时免费体验，生成和下载都无需支付。后续如有收费会提前在页面明确说明。"
  },
  {
    q: "能保证通过报名审核吗？",
    a: "不能承诺。工具会按你确认的尺寸、底色和 KB 生成文件，但报名系统可能还有拍摄时间、五官遮挡、清晰度等人工规则，请以官方要求为准。"
  },
  {
    q: "没有识别准确怎么办？",
    a: "直接切到“手动选择”选常见规格，或者修改底色和最大 KB。识别失败不会阻塞制作流程。"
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
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span>报名照急救站</span> 限时免费 · 30 秒 · 不下载 App</p>
          <h1>
            要求发来。
            <br />
            <em>照片出片。</em>
          </h1>
          <p className="hero-sub">
            白底、295×413、小于100K、JPG……把报名系统那句要求原样丢进来。
            自动识别规格，裁好、换底、压到指定大小。
          </p>
          <div className="hero-actions">
            <Link href="#studio" className="button primary">现在做一张 <span>↘</span></Link>
            <a href="#specs" className="text-link">不知道规格？直接选常见尺寸</a>
          </div>
          <ul className="proof-row" aria-label="产品特点">
            <li><strong>4 种</strong><span>要求输入方式</span></li>
            <li><strong>0 上传</strong><span>人脸默认本地处理</span></li>
            <li><strong>24h</strong><span>任务数据自动过期</span></li>
          </ul>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="photo-frame">
            <div className="portrait-illustration">
              <span className="portrait-head" />
              <span className="portrait-neck" />
              <span className="portrait-body" />
            </div>
            <div className="crop-mark top-left" />
            <div className="crop-mark top-right" />
            <div className="crop-mark bottom-left" />
            <div className="crop-mark bottom-right" />
          </div>
          <div className="spec-float">
            <span className="float-index">REQ. 01</span>
            <strong>白底 · 一寸</strong>
            <p>295 × 413 px</p>
            <div><span>≤ 100 KB</span><b>已校准</b></div>
          </div>
          <div className="stamp">中国报名照<br />应急处理</div>
        </div>
      </section>

      <PhotoStudio />

      <section className="spec-section" id="specs">
        <div className="section-heading">
          <p className="section-kicker">规格不是猜的</p>
          <h2>先从常见规格开始</h2>
          <p>不确定报名系统写了什么，也可以直接选。具体像素、KB 和底色仍以系统原文为准。</p>
        </div>
        <div className="catalog-grid">
          {SPEC_CATALOG.map((item, index) => (
            <CatalogSpecButton key={item.id} id={item.id} label={`${item.label}，${item.widthPx}乘${item.heightPx}像素`}>
              <span className="catalog-number">{String(index + 1).padStart(2, "0")}</span>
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
          <p className="section-kicker">不是修图软件</p>
          <h2>只解决“交不上”</h2>
        </div>
        <div className="how-grid">
          <article>
            <span>01</span>
            <h3>看懂要求</h3>
            <p>粘贴文字、说一句、传截图或手动选。尺寸、底色、KB 被拆成明确参数。</p>
          </article>
          <article>
            <span>02</span>
            <h3>按参数处理</h3>
            <p>指定像素裁切，本地抠图换底色，按目标 KB 逐级压缩，不靠模型瞎猜数字。</p>
          </article>
          <article>
            <span>03</span>
            <h3>核对再下载</h3>
            <p>结果页直接显示实测尺寸、文件大小和底色。确认无误后即可免费下载安装到本地。</p>
          </article>
        </div>
      </section>

      <section className="seo-guides">
        <div>
          <p className="section-kicker">常见问题与尺寸教程</p>
          <h2>你卡在哪一步？</h2>
        </div>
        <div className="guide-links">
          <Link href="/guides/295x413-photo"><span>01</span>295×413 照片怎么制作<em>→</em></Link>
          <Link href="/guides/photo-under-100kb"><span>02</span>报名照片怎么压到 100KB 以下<em>→</em></Link>
          <Link href="/guides/one-inch-photo"><span>03</span>一寸照片尺寸与底色说明<em>→</em></Link>
          <Link href="/guides/white-background-id-photo"><span>04</span>白底证件照怎么快速制作<em>→</em></Link>
        </div>
      </section>

      <section className="faq-section" id="faq">
        <div className="section-heading">
          <p className="section-kicker">先把丑话说清楚</p>
          <h2>常见问题</h2>
        </div>
        <div className="faq-list">
          {faqs.map((item, index) => (
            <details key={item.q} open={index === 0}>
              <summary><span>{String(index + 1).padStart(2, "0")}</span>{item.q}<i>+</i></summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="final-cta">
        <p>报名截止还有 20 分钟？</p>
        <h2>别再研究参数了。</h2>
        <Link href="#studio" className="button inverse">30 秒做一张 <span>↘</span></Link>
      </section>
    </main>
  );
}
