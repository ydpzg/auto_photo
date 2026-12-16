# Google 收录设置

网站已输出可抓取的服务端 HTML、canonical、`/sitemap.xml`、`/robots.txt` 和结构化数据。发布后还需在 Google Search Console 验证网站所有权并提交 sitemap；提交不保证收录或排名，Google 会自行决定抓取和索引时间。

## 验证并提交 sitemap

1. 打开 [Google Search Console](https://search.google.com/search-console)，使用 Google 账号登录。
2. 添加资源，建议选 **网址前缀**，填写 `https://auto-photo.vercel.app/`。
3. 选择 **HTML 标记** 验证方式，复制验证值（`content` 属性里的字符串）。
4. 在 Vercel 项目 Settings → Environment Variables 新增 `GOOGLE_SITE_VERIFICATION`，粘贴验证值，然后重新部署。
5. 回到 Search Console 点击验证。成功后进入 **站点地图**，提交 `sitemap.xml`。
6. 用 **网址检查**分别检查首页和 `/guides/295x413-photo`，点击“请求编入索引”。

## 发布后检查

- `https://auto-photo.vercel.app/robots.txt` 可访问，且 sitemap URL 指向生产域名。
- `https://auto-photo.vercel.app/sitemap.xml` 返回首页、教程和政策页面，不应含有 localhost。
- 页面源代码包含正确的 title、description、canonical，以及 `index, follow`。
- 网站和各页面允许 Googlebot 未登录访问；若 Vercel Deployment Protection 开启，需关闭生产域名的访问保护。

Google 收录可能需要几天到几周。内容质量、外部链接和网站可访问性也会影响发现与收录；Search Console 的 sitemap 和请求索引仅用于告知 Google，不会强制收录。
