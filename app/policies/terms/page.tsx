import type { Metadata } from "next";
export const metadata: Metadata = { title: "用户协议", description: "一寸通服务内容、使用边界和责任说明。" };
export default function TermsPage() {
  return <main className="policy-page"><p className="section-kicker">生效日期：2026-12-16</p><h1>用户协议</h1><p className="policy-lead">一寸通是按用户确认的规格处理报名照的工具，不提供官方审核结果或通过承诺。</p><div className="policy-content"><h2>1. 服务内容</h2><p>提供报名要求识别、尺寸裁切、背景处理、文件压缩和下载。当前为限时免费体验，后续服务规则如有调整会在页面另行说明。</p><h2>2. 用户责任</h2><p>你应确保有权使用上传照片，并核对报名系统最新要求。不得上传违法、侵权、冒用他人身份或包含无关第三人隐私的图片。</p><h2>3. 不保证审核通过</h2><p>报名系统可能含有人工规则、拍摄时间、五官遮挡和清晰度要求。我们只保证按你确认的参数输出文件，不承诺报名审核必定通过。</p><h2>4. 使用限制</h2><p>不得批量抓取、攻击服务或用于违法犯罪。异常请求可能被限流或终止。</p><h2>5. 协议更新</h2><p>服务规则变更时会在本页面更新。继续使用即表示接受更新后的协议。</p></div></main>;
}
