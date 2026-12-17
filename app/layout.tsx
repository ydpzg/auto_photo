import type { Metadata, Viewport } from "next";
import "./globals.css";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import AnalyticsConsent from "@/components/AnalyticsConsent";
import PageAnalytics from "@/components/PageAnalytics";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://auto-photo.vercel.app").replace(/\/$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "报名照在线制作｜证件照裁切、换底色、压缩KB - 一寸通",
    template: "%s｜一寸通"
  },
  description:
    "免费在线制作报名照和证件照。粘贴、语音或截图输入要求，自动识别尺寸、底色和KB，裁切、换底、压缩并下载。人像默认在浏览器本地处理。",
  keywords: ["报名照", "证件照", "一寸照片", "295×413", "照片压缩100K", "白底证件照"],
  alternates: { canonical: "/" },
  openGraph: {
    title: "一寸通报名照制作｜按提示轻松做好",
    description: "准备报名要求和正脸照，按步骤完成裁切、换底和压缩。人像默认在浏览器本地处理。",
    url: siteUrl,
    siteName: "一寸通",
    locale: "zh_CN",
    type: "website"
  },
  robots: { index: true, follow: true },
  verification: process.env.GOOGLE_SITE_VERIFICATION
    ? { google: process.env.GOOGLE_SITE_VERIFICATION }
    : undefined,
  icons: { icon: "/icon.svg" }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f5f7fa"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        <SiteHeader />
        <PageAnalytics />
        {children}
        <SiteFooter />
        <AnalyticsConsent />
      </body>
    </html>
  );
}
