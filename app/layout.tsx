import type { Metadata, Viewport } from "next";
import "./globals.css";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "报名照在线制作｜按报名要求自动裁切、换底、压缩到100KB",
    template: "%s｜一寸通"
  },
  description:
    "粘贴、语音或截图输入报名照要求，自动识别尺寸、底色和文件大小，在线裁剪、换底色、压缩到100KB并下载。",
  keywords: ["报名照", "证件照", "一寸照片", "295×413", "照片压缩100K", "白底证件照"],
  alternates: { canonical: "/" },
  openGraph: {
    title: "报名照急救站｜30秒按报名要求出片",
    description: "要求发来，照片出片。尺寸、底色、KB一次处理正确。",
    url: siteUrl,
    siteName: "一寸通",
    locale: "zh_CN",
    type: "website"
  },
  robots: { index: true, follow: true },
  icons: { icon: "/icon.svg" }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f2efdf"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        <SiteHeader />
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
