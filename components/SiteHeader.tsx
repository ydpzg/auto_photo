import Link from "next/link";

export default function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" className="brand" aria-label="一寸通首页">
        <span className="brand-mark" aria-hidden="true">
          <i />
        </span>
        <span>
          <strong>一寸通</strong>
          <small>报名照急救站</small>
        </span>
      </Link>
      <nav aria-label="主导航">
        <Link href="/#studio">开始制作</Link>
        <Link href="/#specs">常见规格</Link>
        <Link href="/#faq">常见问题</Link>
      </nav>
      <Link className="header-cta" href="/#studio">限时免费制作</Link>
    </header>
  );
}
