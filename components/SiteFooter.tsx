import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div>
        <strong>一寸通</strong>
        <p>把报名要求翻译成一张能交的照片。</p>
      </div>
      <nav aria-label="页脚导航">
        <Link href="/policies/privacy">隐私政策</Link>
        <Link href="/policies/terms">用户协议</Link>
        <Link href="/policies/refund">退款说明</Link>
        <a href="mailto:support@example.com">联系客服</a>
      </nav>
      <p className="footer-note">
        规格供参考；报名页面另有说明时，以页面要求为准。人像照片在浏览器本地处理。
      </p>
    </footer>
  );
}
